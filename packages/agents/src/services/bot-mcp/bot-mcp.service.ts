import { Errors } from '@miolo/errors';
import { createHash } from 'node:crypto';
import { botMcpAuthCancel, botMcpAuthStart, botMcpAuthStatus } from './bot-mcp-auth.utils';
import { botMcpConfig, botMcpConfigAdd } from './bot-mcp-config.utils';
import { botMcpConnect, botMcpDisconnect, botMcpKey } from './bot-mcp.utils';
import type * as BotMcpTypes from '../../types/bot-mcp.types';
import type { BotTarget } from '../../types/bot.types';
import type { ToolRegistration } from '@earendil-works/pi-durable';
import type * as ContractsTypes from '@miolo/contracts';

export function makeBotMcpService(params: BotMcpTypes.BotMcpServiceParams) {
  const deps: BotMcpTypes.BotMcpServiceDeps = {
    ...params,
    connections: new Map(),
    preparing: new Map(),
    sessions: new Map(),
    providers: new Map(),
  };

  return {
    actions: {
      prepare: async (target: BotTarget): Promise<ToolRegistration[]> => {
        const owner = `${target.instanceId}/${target.botId}`;
        const previous = deps.preparing.get(owner) ?? Promise.resolve();

        const running = previous.then(async () => {
          const config = await botMcpConfig(target);
          const enabled = config.servers.filter(({ config: server }) => server.enabled !== false && server.disabled !== true);
          const keys = new Set(enabled.map(({ name }) => botMcpKey(target, name)));
          const prefix = `${owner}:`;
          const removed = [...deps.connections].filter(([key]) => key.startsWith(prefix) && !keys.has(key));

          await Promise.all(removed.map(async ([key, connection]) => {
            deps.connections.delete(key);
            await botMcpDisconnect(connection);
          }));

          return (await Promise.all(enabled.map((entry) => botMcpConnect(deps, target, entry)))).flat();
        });

        const settled = running.then(() => undefined, () => undefined);

        deps.preparing.set(owner, settled);

        try {
          return await running;
        } finally {
          if (deps.preparing.get(owner) === settled) {
            deps.preparing.delete(owner);
          }
        }
      },

      close: async (target: Pick<BotTarget, 'instanceId' | 'botId'>) => {
        const owner = `${target.instanceId}/${target.botId}`;

        await deps.preparing.get(owner);

        const prefix = `${owner}:`;
        const selected = [...deps.connections].filter(([key]) => key.startsWith(prefix));

        await Promise.all(selected.map(async ([key, connection]) => {
          deps.connections.delete(key);
          await botMcpDisconnect(connection);
        }));
      },
      closeAll: async () => {
        await Promise.all(deps.preparing.values());
        const selected = [...deps.connections.values()];
        deps.connections.clear();
        await Promise.all(selected.map(botMcpDisconnect));
      },
      add: async (input: Pick<ContractsTypes.BotMcpAddInput, 'name' | 'address'>) => botMcpConfigAdd(input),
      test: async (target: BotTarget, name: string): Promise<ContractsTypes.BotMcpTestResult> => {
        const entry = (await botMcpConfig(target)).servers.find((server) => server.name === name);

        if (!entry || entry.config.enabled === false || entry.config.disabled === true) {
          return { isOk: false, needsLogin: false, tools: [], reason: 'Turn it on for this bot first.' };
        }

        const key = botMcpKey(target, name);
        const previous = deps.connections.get(key);

        if (previous) {
          deps.connections.delete(key);
          await botMcpDisconnect(previous);
        }

        await botMcpConnect(deps, target, entry);

        const connection = deps.connections.get(key);

        if (!connection || connection.error) {
          return { isOk: false, needsLogin: connection?.needsLogin ?? false, tools: [], reason: connection?.detail ?? connection?.error ?? 'Cannot connect.' };
        }

        return { isOk: true, needsLogin: false, tools: connection.catalog.map((tool) => tool.name), reason: null };
      },
      signIn: async (target: BotTarget, name: string) => {
        const entry = (await botMcpConfig(target)).servers.find((server) => server.name === name);

        if (!entry || entry.isBotLocal || entry.config.url === undefined || entry.config.enabled === false || entry.config.disabled === true) {
          throw new Errors.NOT_FOUND({ resource: 'mcp', resourceId: name });
        }

        return botMcpAuthStart(deps, entry.config.url);
      },
      signInCancel: async (target: BotTarget, name: string) => {
        const entry = (await botMcpConfig(target)).servers.find((server) => server.name === name);

        if (entry?.config.url === undefined) {
          throw new Errors.NOT_FOUND({ resource: 'mcp', resourceId: name });
        }

        return botMcpAuthCancel(deps, entry.config.url);
      },
    },
    queries: {
      shared: async (): Promise<ContractsTypes.BotMcpShared> => (await botMcpConfig()).servers.map(({ name, source }) => ({ name, source })),
      catalog: async (target: BotTarget): Promise<ContractsTypes.BotMcpCatalog> => {
        const config = await botMcpConfig(target);

        const results = await Promise.all(config.servers.map(async (entry) => {
          const saved = deps.connections.get(botMcpKey(target, entry.name));
          const sourceFingerprint = createHash('sha256').update(JSON.stringify(entry)).digest('hex');
          const connection = saved?.sourceFingerprint === sourceFingerprint ? saved : undefined;
          const isEnabled = entry.config.enabled !== false && entry.config.disabled !== true;
          let status: ContractsTypes.BotMcpCatalog['servers'][number]['status'] = 'disconnected';

          if (!isEnabled) {
            status = 'disabled';
          } else if (connection?.error) {
            status = 'error';
          } else if (connection?.client.connectionState === 'connected') {
            status = 'connected';
          } else if (connection?.client.connectionState === 'connecting') {
            status = 'connecting';
          }

          const serverUrl = entry.config.url;

          const auth = serverUrl !== undefined && !entry.isBotLocal
            ? await botMcpAuthStatus(deps, serverUrl)
            : { status: 'none' as const };

          let authState: ContractsTypes.BotMcpCatalog['servers'][number]['auth'] = 'none';

          if (connection?.needsLogin) {
            authState = 'required';
          } else if (auth.status === 'authorized') {
            authState = 'authorized';
          }

          const server: ContractsTypes.BotMcpCatalog['servers'][number] = {
            name: entry.name,
            description: entry.config.description ?? '',
            source: entry.source,
            transport: entry.config.command === undefined ? 'http' : 'stdio',
            isEnabled,
            isBotLocal: entry.isBotLocal,
            status,
            auth: authState,
            tools: status === 'connected' ? connection?.catalog ?? [] : [],
          };

          return { server, error: connection?.error };
        }));

        const diagnostics = [
          ...config.diagnostics,
          ...results.flatMap(({ server, error }) => error ? [{ source: server.source, server: server.name, message: error }] : []),
        ];

        return { servers: results.map(({ server }) => server), diagnostics };
      },
      authStatus: async (target: BotTarget, name: string) => {
        const entry = (await botMcpConfig(target)).servers.find((server) => server.name === name);

        if (!entry || entry.isBotLocal || entry.config.url === undefined) {
          throw new Errors.NOT_FOUND({ resource: 'mcp', resourceId: name });
        }

        return botMcpAuthStatus(deps, entry.config.url);
      },
    },
  };
}

export type BotMcpService = ReturnType<typeof makeBotMcpService>;
