import { OUTSIDE_WAIT_SECONDS_MAX, outsideToolRead, outsideToolSend, outsideWaitInput } from '@miolo/contracts';
import { lockUrl, makeLockService, pathDataDir } from '@miolo/core';
import { errorSchemas } from '@miolo/errors';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createORPCClient, ORPCError } from '@orpc/client';
import { RPCLink } from '@orpc/client/fetch';
import { SERVICE_MCP_NAME_FLAG, SERVICE_MCP_NAME_MAX, SERVICE_MCP_NOT_FOUND, SERVICE_MCP_NOT_RUNNING, SERVICE_MCP_SKIPPED_WORDS } from './service.constants';
import type { contract } from '@miolo/contracts';
import type { ContractRouterClient } from '@orpc/contract';

export async function serviceMcp(args: string[]): Promise<void> {
  const locks = makeLockService({ dataDir: pathDataDir() });
  const named = args.indexOf(SERVICE_MCP_NAME_FLAG);
  const fixedName = named >= 0 ? args[named + 1]?.trim() : undefined;
  const server = new McpServer({ name: 'miolo', version: '1.0.0' });

  server.registerTool('miolo_bots', {
    description: 'List the Miolo bots that accept messages from outside agents, with the space each one belongs to.',
    annotations: { readOnlyHint: true },
  }, async () => serviceMcpCall(async (rpc) => JSON.stringify(await rpc.outside.bots(), null, 2)));

  server.registerTool('miolo_send', {
    description: 'Send a message to a Miolo bot. It lands in your own conversation with that bot, which the owner can read in Miolo. Returns a deliveryId right away; call miolo_wait with it for the answer.',
    inputSchema: outsideToolSend,
  }, async (input) => serviceMcpCall(async (rpc) => {
    const { deliveryId } = await rpc.outside.send({ ...input, agent: serviceMcpAgent() });

    return `Sent. deliveryId: ${deliveryId}`;
  }));

  server.registerTool('miolo_wait', {
    description: `Wait for a bot's answer to a message sent with miolo_send. Returns the answer, or says the bot is still working (call again) or is waiting for the owner to answer in Miolo. Waits at most ${OUTSIDE_WAIT_SECONDS_MAX} seconds per call.`,
    inputSchema: outsideWaitInput,
    annotations: { readOnlyHint: true },
  }, async (input) => serviceMcpCall(async (rpc) => {
    const { status, text } = await rpc.outside.wait(input);

    return status === 'working' ? 'The bot is still working. Call miolo_wait again.' : `${status}: ${text ?? ''}`.trim();
  }));

  server.registerTool('miolo_read', {
    description: 'Read the latest messages of your own conversation with a Miolo bot, including what the owner wrote there.',
    inputSchema: outsideToolRead,
    annotations: { readOnlyHint: true },
  }, async (input) => serviceMcpCall(async (rpc) => {
    const { messages } = await rpc.outside.read({ ...input, agent: serviceMcpAgent() });

    return messages.length === 0
      ? 'No conversation with this bot yet.'
      : messages.map((message) => `[${new Date(message.at).toISOString()}] ${message.from}: ${message.text}`).join('\n\n');
  }));

  await server.connect(new StdioServerTransport());

  function serviceMcpAgent(): string {
    const words = (server.server.getClientVersion()?.name ?? 'Outside agent')
      .split(/[\s_-]+/u)
      .filter((word) => word !== '' && !SERVICE_MCP_SKIPPED_WORDS.has(word.toLowerCase()));

    const label = fixedName === undefined || fixedName === '' ? words.map((word) => `${word.charAt(0).toUpperCase()}${word.slice(1)}`).join(' ') : fixedName;

    return label === '' ? 'Outside agent' : label.slice(0, SERVICE_MCP_NAME_MAX);
  }

  async function serviceMcpCall(run: (rpc: ContractRouterClient<typeof contract>) => Promise<string>) {
    const lock = await locks.queries.find();

    if (!lock) {
      return { content: [{ type: 'text' as const, text: SERVICE_MCP_NOT_RUNNING }], isError: true };
    }

    const rpc: ContractRouterClient<typeof contract> = createORPCClient(new RPCLink({
      origin: lockUrl(lock.port),
      url: '/rpc',
      headers: { authorization: `Bearer ${lock.token}` },
    }));

    try {
      return { content: [{ type: 'text' as const, text: await run(rpc) }] };
    } catch (error) {
      const text = error instanceof Error ? serviceMcpRefusal(error) : 'Miolo refused the request.';

      return { content: [{ type: 'text' as const, text }], isError: true };
    }
  }

  function serviceMcpRefusal(error: Error | ORPCError<string, object>): string {
    if (!(error instanceof ORPCError)) {
      return error.message;
    }

    if (error.code === 'NOT_FOUND') {
      return SERVICE_MCP_NOT_FOUND;
    }

    const fields = errorSchemas.VALIDATION_ERROR.data.safeParse(error.data).data?.fields;

    return fields ? Object.values(fields).map((field) => field.message).join(' ') : error.message;
  }
}
