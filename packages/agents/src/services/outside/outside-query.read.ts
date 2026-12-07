import { botQueryHistory } from '../bot/bot-query.history';
import { botTarget } from '../bot/bot.utils';
import { outsideBound } from './outside.utils';
import type * as BotTypes from '../../types/bot.types';
import type * as OutsideTypes from '../../types/outside.types';
import type { OutsideReadResult } from '@miolo/contracts';

export async function outsideQueryRead(deps: BotTypes.BotServiceDeps, { last, ...params }: OutsideTypes.OutsideReadParams): Promise<OutsideReadResult> {
  const { name } = botTarget(deps, params);
  const { conversationId } = await outsideBound(deps, params);

  if (conversationId === null) {
    return { messages: [] };
  }

  const chat = await botQueryHistory(deps, {
    instanceId: params.instanceId,
    botId: params.botId,
    conversationId,
  });

  const messages = chat.messages.flatMap((message) => {
    const text = message.parts.flatMap((part) => (part.type === 'text' ? [part.text] : [])).join('\n').trim();

    return text === '' ? [] : [{ from: message.role === 'assistant' ? name : message.from ?? 'Owner', at: message.at, text }];
  });

  return { messages: messages.slice(-last) };
}
