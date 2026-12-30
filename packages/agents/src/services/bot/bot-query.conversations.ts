import { botConversationList } from './bot-conversation.utils';
import { botQuestionAsking } from './bot-question.utils';
import { botThreadConversations } from './bot-thread.utils';
import { botOpen } from './bot.utils';
import type * as BotTypes from '../../types/bot.types';
import type { BotConversation } from '@miolo/contracts';

export async function botQueryConversations(deps: BotTypes.BotServiceDeps, { instanceId, botId }: BotTypes.BotTargetParams): Promise<BotConversation[]> {
  const target = { instanceId, botId };

  const open = await botOpen(deps, target);

  const [conversations, threads] = await Promise.all([
    botConversationList(deps, target, open),
    botThreadConversations(deps, target, open),
  ]);

  return [...conversations, ...threads].map((conversation) => ({
    ...conversation,
    asking: botQuestionAsking(deps, { ...target, conversationId: conversation.id }),
  }));
}
