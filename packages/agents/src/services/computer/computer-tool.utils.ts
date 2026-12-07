import { defineExtension, defineTool } from '@earendil-works/pi-durable';
import { toLlmContent } from '@earendil-works/pi-mcp';
import { Type } from 'typebox';
import { chromeToolsForBot } from '../chrome/chrome-tool.utils';
import { COMPUTER_CALL_MS, COMPUTER_PREFIX, COMPUTER_PROMPT, COMPUTER_READ_ONLY, COMPUTER_TOOLS } from './computer.constants';
import { computerConnect } from './computer.utils';
import type { BotTarget } from '../../types/bot.types';
import type { ComputerBotTools, ComputerDeps } from '../../types/computer.types';
import type { JsonObject } from '@earendil-works/pi-durable';

export async function computerToolsForBot(runtimesDir: string, target: Pick<BotTarget, 'computer' | 'chrome' | 'name'>): Promise<ComputerBotTools> {
  return computerToolsJoin(await computerToolsOwn(runtimesDir, target), await chromeToolsForBot(target));
}

async function computerToolsOwn(runtimesDir: string, target: Pick<BotTarget, 'computer' | 'name'>): Promise<ComputerBotTools> {
  if (!target.computer) {
    return { extensions: [], readOnly: [], questions: [], prompt: '' };
  }

  const connected = await computerConnect(runtimesDir);

  if (connected.kind === 'failed') {
    return { extensions: [], readOnly: [], questions: [], prompt: `# Using the computer\nComputer control is on for you but not available now: ${connected.reason}` };
  }

  const made = computerToolsExtension({ driver: connected.driver });

  const questions = made.names.map((name): ComputerBotTools['questions'][number] => [
    name,
    (args) => `${target.name} wants to use the computer: ${name.slice(COMPUTER_PREFIX.length).replaceAll('_', ' ')} ${JSON.stringify(args).slice(0, 300)}`,
  ]);

  return { extensions: [made.extension], readOnly: made.readOnly, questions, prompt: COMPUTER_PROMPT };
}

function computerToolsJoin(...parts: ComputerBotTools[]): ComputerBotTools {
  return {
    extensions: parts.flatMap((part) => part.extensions),
    readOnly: parts.flatMap((part) => part.readOnly),
    questions: parts.flatMap((part) => part.questions),
    prompt: parts.map((part) => part.prompt).filter(Boolean).join('\n\n'),
  };
}

function computerToolsExtension({ driver }: ComputerDeps) {
  const shown = driver.tools.filter((tool) => COMPUTER_TOOLS.includes(tool.name));

  const tools = shown.map((tool) => defineTool({
    name: `${COMPUTER_PREFIX}${tool.name}`,
    description: tool.description ?? tool.name,
    parameters: Type.Unsafe<JsonObject>({
      ...tool.inputSchema,
      type: 'object',
      properties: tool.inputSchema.properties ?? {},
    }),
    replay: 'unsafe',
    execute: async (args, _api, context) => {
      try {
        const result = await driver.client.callTool(tool.name, args, { signal: context.abortSignal, timeoutMs: COMPUTER_CALL_MS });

        return { output: toLlmContent(result), isError: result.isError === true };
      } catch (error) {
        context.abortSignal?.throwIfAborted();

        return { output: [{ type: 'text' as const, text: `The computer action failed: ${error instanceof Error ? error.message : 'unknown reason'}.` }], isError: true };
      }
    },
  }));

  const readOnly = shown.filter((tool) => COMPUTER_READ_ONLY.has(tool.name)).map((tool) => `${COMPUTER_PREFIX}${tool.name}`);

  return { extension: defineExtension({ name: 'miolo.computer', tools }), readOnly, names: tools.map((tool) => tool.name) };
}
