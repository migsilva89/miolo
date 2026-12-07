import { getAgentDir } from '@earendil-works/pi-coding-agent';
import { Errors } from '@miolo/errors';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { match } from 'ts-pattern';
import { botMcpDocument, botMcpServer } from '../../types/bot-mcp.types';
import type { BotMcpConfig, BotMcpEntry } from '../../types/bot-mcp.types';
import type { BotTarget } from '../../types/bot.types';
import type { BotMcpAddInput } from '@miolo/contracts';

export async function botMcpConfig(target?: BotTarget): Promise<BotMcpConfig> {
  const shared = [join(getAgentDir(), 'mcp.json'), join(homedir(), '.agents', 'mcp.json')];
  const local = target ? [join(target.dir, '.agents', 'mcp.json'), join(target.dir, '.pi', 'mcp.json')] : [];

  const sources = [
    ...shared.map((source) => ({ source, isBotLocal: false })),
    ...local.map((source) => ({ source, isBotLocal: true })),
  ];

  const servers = new Map<string, BotMcpEntry>();
  const diagnostics: BotMcpConfig['diagnostics'] = [];

  const loaded = await Promise.all(sources.map(async ({ source, isBotLocal }) => {
    try {
      return { source, isBotLocal, content: await readFile(source, 'utf8'), error: '' };
    } catch (error) {
      return {
        source,
        isBotLocal,
        content: '',
        error: match(error).with({ code: 'ENOENT' }, () => 'missing').otherwise(() => 'unreadable'),
      };
    }
  }));

  for (const { source, isBotLocal, content, error } of loaded) {
    if (target && !isBotLocal && !target.inherit.includes('mcp')) {
      continue;
    }

    if (error) {
      if (error === 'unreadable') {
        diagnostics.push({ source, message: 'Cannot read MCP file.' });
      }
      continue;
    }

    let document: ReturnType<typeof botMcpDocument.safeParse>;

    try {
      document = botMcpDocument.safeParse(JSON.parse(content));
    } catch {
      diagnostics.push({ source, message: 'Invalid MCP file. Expected JSON with an mcpServers object.' });
      continue;
    }

    if (!document.success) {
      diagnostics.push({ source, message: 'Invalid MCP file. Expected JSON with an mcpServers object.' });
      continue;
    }

    for (const [name, value] of Object.entries(document.data.mcpServers)) {
      if (target && !isBotLocal && target.sharedMcp !== null && !target.sharedMcp.includes(name)) {
        continue;
      }

      servers.delete(name);
      const parsed = botMcpServer.safeParse(value);

      if (!parsed.success) {
        diagnostics.push({
          source,
          server: name,
          message: 'Invalid MCP server. Expected one stdio command or HTTP URL.',
        });
        continue;
      }

      servers.set(name, {
        name,
        source,
        config: parsed.data,
        isBotLocal,
      });
    }
  }

  return { servers: [...servers.values()], diagnostics };
}

export async function botMcpConfigAdd({ name, address }: Pick<BotMcpAddInput, 'name' | 'address'>): Promise<void> {
  const file = join(homedir(), '.agents', 'mcp.json');
  const text = await readFile(file, 'utf8').catch(() => '{"mcpServers":{}}');
  let document: ReturnType<typeof botMcpDocument.safeParse>;

  try {
    document = botMcpDocument.safeParse(JSON.parse(text));
  } catch {
    throw new Errors.VALIDATION_ERROR({ fields: { address: { message: `${file} is not valid JSON; fix it first` } } });
  }

  if (!document.success) {
    throw new Errors.VALIDATION_ERROR({ fields: { address: { message: `${file} has no mcpServers object; fix it first` } } });
  }

  if (name in document.data.mcpServers) {
    throw new Errors.VALIDATION_ERROR({ fields: { name: { message: 'A server with this name already exists' } } });
  }

  const [command = '', ...args] = address.split(/\s+/u);
  const isAddress = /^[a-z][a-z0-9+.-]*:\/\//iu.test(address);
  const server = isAddress ? { url: address } : { command, args };

  if (!botMcpServer.safeParse(server).success) {
    throw new Errors.VALIDATION_ERROR({ fields: { address: { message: 'Use an https:// address or a command' } } });
  }

  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, `${JSON.stringify({ ...document.data, mcpServers: { ...document.data.mcpServers, [name]: server } }, null, 2)}\n`);
}
