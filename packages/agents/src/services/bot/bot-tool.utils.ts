import { defineExtension, defineTool, ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable';
import { errorsReason } from '@miolo/errors';
import { botToolArgs, botToolReply } from '../../types/bot.types';
import { BOT_TOOLS } from './bot.constants';
import type * as BotTypes from '../../types/bot.types';

export function botToolKey({ instanceId, botId }: BotTypes.BotTargetParams): string {
  return `${instanceId}/${botId}`;
}

export function botToolChatKey(target: BotTypes.BotTargetParams, conversationId: number = target.conversationId ?? ROOT_CONVERSATION_ID): string {
  return `${botToolKey(target)}/${conversationId}`;
}

export function botToolBusy(busy: Set<string>, target: BotTypes.BotTargetParams): boolean {
  const prefix = `${botToolKey(target)}/`;

  return [...busy].some((key) => key.startsWith(prefix));
}

export function botToolExtension(target: BotTypes.BotTarget) {
  return defineExtension({
    name: BOT_TOOLS,
    tools: target.tools.map((tool) => defineTool({
      name: tool.name,
      description: tool.description,
      parameters: tool.parameters,
      replay: tool.writes ? 'unsafe' : 'safe',
      executionMode: tool.writes ? 'sequential' : undefined,
      execute: async (args) => {
        try {
          const { text, images } = botToolReply.parse(await tool.run(botToolArgs.parse(args)));

          return { output: [{ type: 'text', text }, ...images.map((image) => ({ type: 'image' as const, ...image }))] };
        } catch (error) {
          return { isError: true, output: [{ type: 'text', text: errorsReason(error) }] };
        }
      },
    })),
  });
}
