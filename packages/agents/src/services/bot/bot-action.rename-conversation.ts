import { botConversationFound, botConversationName } from './bot-conversation.utils';
import { botToolKey } from './bot-tool.utils';
import { botOpen } from './bot.utils';
import type * as BotTypes from '../../types/bot.types';

export async function botActionRenameConversation(
  deps: BotTypes.BotServiceDeps,
  { instanceId, botId, conversationId, name }: BotTypes.BotRenameConversationParams,
): Promise<void> {
  const base = { instanceId, botId };
  const open = await botOpen(deps, base);

  await botConversationFound(deps, base, open, conversationId);
  await botConversationName(open, conversationId, name);
  deps.chatEvents.dispatchEvent(new Event(botToolKey(base)));
}
