import { defineTool } from '@earendil-works/pi-durable';
import { McpAuthRequiredError, McpClient, StdioTransport, StreamableHttpTransport, toLlmContent } from '@earendil-works/pi-mcp';
import { McpOAuthAuthorizationRequiredError } from '@earendil-works/pi-mcp/oauth';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Type } from 'typebox';
import { botMcpAuthProvider } from './bot-mcp-auth.utils';
import { botMcpConfig } from './bot-mcp-config.utils';
import type * as BotMcpTypes from '../../types/bot-mcp.types';
import type { BotTarget } from '../../types/bot.types';
import type { JsonObject, ToolRegistration } from '@earendil-works/pi-durable';
import type { Tool } from '@earendil-works/pi-mcp';

export function botMcpKey(target: BotTarget, name: string): string {
  return `${target.instanceId}/${target.botId}:${name}`;
}

function botMcpToolName(server: string, tool: Tool, fingerprint: string): string {
  const prefix = `mcp_${server}_${tool.name}`.replace(/[^A-Za-z0-9_-]/gu, '_').slice(0, 35);
  const suffix = createHash('sha256').update(JSON.stringify([server, tool, fingerprint])).digest('hex').slice(0, 24);

  return `${prefix}_${suffix}`;
}

function botMcpTools(connection: BotMcpTypes.BotMcpConnection, target: BotTarget, entry: BotMcpTypes.BotMcpEntry, tools: Tool[]): ToolRegistration[] {
  return tools.map((tool) => defineTool({
    name: botMcpToolName(entry.name, tool, connection.fingerprint),
    description: tool.description ?? tool.name,
    parameters: Type.Unsafe<JsonObject>({
      ...tool.inputSchema,
      type: 'object',
      properties: tool.inputSchema.properties ?? {},
    }),
    replay: 'unsafe',
    execute: async (args, api, context) => {
      const current = (await botMcpConfig(target)).servers.find(({ name }) => name === entry.name);
      const isCurrent = current && createHash('sha256').update(JSON.stringify(current)).digest('hex') === connection.sourceFingerprint;

      if (!connection.active || !isCurrent || current.config.enabled === false || current.config.disabled === true) {
        return { output: [{ type: 'text' as const, text: 'MCP server is switched off.' }], isError: true };
      }

      try {
        const result = await connection.client.callTool(tool.name, args, {
          signal: context.abortSignal,
          timeoutMs: 60_000,
          onProgress: ({ progress, total }) => api.output(`MCP progress: ${progress}${total === undefined ? '' : `/${total}`}\n`),
        });

        return { output: toLlmContent(result), isError: result.isError === true };
      } catch {
        context.abortSignal?.throwIfAborted();
        return { output: [{ type: 'text' as const, text: 'MCP tool call failed.' }], isError: true };
      }
    },
  }));
}

export async function botMcpDisconnect(connection: BotMcpTypes.BotMcpConnection): Promise<void> {
  connection.active = false;
  await connection.client.close();
  await connection.ready;
}

export async function botMcpConnect(deps: BotMcpTypes.BotMcpServiceDeps, target: BotTarget, entry: BotMcpTypes.BotMcpEntry): Promise<ToolRegistration[]> {
  const key = botMcpKey(target, entry.name);
  const serverUrl = entry.config.url;
  const auth = serverUrl !== undefined && !entry.isBotLocal ? await botMcpAuthProvider(deps, serverUrl) : undefined;
  const stored = serverUrl !== undefined && !entry.isBotLocal ? await deps.credentials.get(serverUrl) : null;
  const sourceFingerprint = createHash('sha256').update(JSON.stringify(entry)).digest('hex');
  const fingerprint = createHash('sha256').update(JSON.stringify([entry, stored])).digest('hex');
  const previous = deps.connections.get(key);

  if (previous?.fingerprint === fingerprint && previous.active && !previous.error) {
    await previous.ready;

    if (previous.hasToolChanges) {
      await botMcpDiscover(previous, target, entry);
    }

    return previous.tools;
  }

  if (previous) {
    deps.connections.delete(key);
    await botMcpDisconnect(previous);
  }

  const client = new McpClient({
    name: 'miolo',
    version: '1.0.0',
    requestTimeoutMs: 10_000,
    roots: [{ uri: pathToFileURL(target.dir).href, name: target.botId }],
  });

  const connection: BotMcpTypes.BotMcpConnection = {
    fingerprint,
    sourceFingerprint,
    client,
    active: true,
    tools: [],
    catalog: [],
    ready: Promise.resolve(),
    hasToolChanges: false,
  };

  deps.connections.set(key, connection);
  client.onNotification('notifications/tools/list_changed', () => {
    connection.hasToolChanges = true;
  });

  connection.ready = (async () => {
    try {
      const config = entry.config;

      const transport = config.command !== undefined
        ? new StdioTransport({
          command: config.command,
          args: config.args,
          env: config.env,
          cwd: resolve(target.dir, config.cwd ?? '.'),
        })
        : new StreamableHttpTransport({
          url: config.url,
          headers: config.headers,
          authProvider: auth,
        });

      await client.connect(transport);
      await botMcpDiscover(connection, target, entry);
    } catch (error) {
      connection.needsLogin = error instanceof McpAuthRequiredError || error instanceof McpOAuthAuthorizationRequiredError;
      connection.error = connection.needsLogin ? 'MCP server requires sign-in.' : 'Cannot connect to MCP server.';
      connection.detail = error instanceof Error ? error.message : String(error);
      connection.tools = [];
      connection.catalog = [];
      await client.close();
    }
  })();

  await connection.ready;

  return connection.tools;
}

async function botMcpDiscover(connection: BotMcpTypes.BotMcpConnection, target: BotTarget, entry: BotMcpTypes.BotMcpEntry): Promise<void> {
  try {
    connection.hasToolChanges = false;
    const tools = await connection.client.listTools();
    const registrations = botMcpTools(connection, target, entry, tools);

    connection.tools = registrations;
    connection.catalog = tools.map((tool, index) => ({
      name: tool.name,
      runtimeName: registrations[index].name,
      title: tool.title ?? tool.name,
      description: tool.description ?? '',
    }));
  } catch {
    connection.tools = [];
    connection.catalog = [];
    connection.error = 'Cannot discover MCP tools.';
    await connection.client.close();
  }
}
