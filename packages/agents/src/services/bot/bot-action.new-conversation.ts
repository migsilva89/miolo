import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context';
import { botConversationFound, botConversationList, botConversationName } from './bot-conversation.utils';
import { botToolKey } from './bot-tool.utils';
import { botChatOpen, botOpen, botTarget } from './bot.utils';
import type * as BotTypes from '../../types/bot.types';
import type { BotConversation } from '@miolo/contracts';

export async function botActionNewConversation(
  deps: BotTypes.BotServiceDeps,
  { instanceId, botId, name }: BotTypes.BotNewConversationParams,
): Promise<BotConversation> {
  const params = { instanceId, botId };
  const open = await botOpen(deps, params);
  const count = (await botConversationList(deps, params, open)).length;

  const conversation = await open.harness.createConversation({
    ownership: { kind: 'ownerless' },
    agent: open.agent.change ?? undefined,
  }, BACKGROUND_CONTEXT);

  await botConversationName(open, conversation.id, name ?? `Conversation ${count + 1}`);
  await botChatOpen(deps, botTarget(deps, params), open, conversation.id);
  deps.chatEvents.dispatchEvent(new Event(botToolKey(params)));

  return botConversationFound(deps, params, open, conversation.id);
}
