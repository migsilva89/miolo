import { botConversationOrder } from './bot-conversation.utils';
import { botToolKey } from './bot-tool.utils';
import { botOpen } from './bot.utils';
import type * as BotTypes from '../../types/bot.types';

export async function botActionMoveConversations(
  deps: BotTypes.BotServiceDeps,
  { instanceId, botId, order }: BotTypes.BotMoveConversationsParams,
): Promise<void> {
  const base = { instanceId, botId };
  const open = await botOpen(deps, base);

  await botConversationOrder(open, order);
  deps.chatEvents.dispatchEvent(new Event(botToolKey(base)));
}
