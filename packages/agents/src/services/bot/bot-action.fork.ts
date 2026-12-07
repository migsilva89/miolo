import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context';
import { botConversationFound, botConversationName } from './bot-conversation.utils';
import { botToolKey } from './bot-tool.utils';
import { botChatOpen, botOpen, botTarget } from './bot.utils';
import type * as BotTypes from '../../types/bot.types';
import type { EntryId } from '@earendil-works/pi-durable';
import type { BotConversation } from '@miolo/contracts';

export async function botActionFork(deps: BotTypes.BotServiceDeps, { entryId, ...params }: BotTypes.BotForkParams): Promise<BotConversation> {
  const open = await botOpen(deps, params);
  const base = { instanceId: params.instanceId, botId: params.botId };
  const source = await botConversationFound(deps, base, open, open.conversation.id);

  // SAFETY: the entry id comes from a message of this conversation; pi-durable refuses an entry it cannot see.
  const forked = await open.conversation.fork(entryId as EntryId, {
    ownership: { kind: 'ownerless' },
    agent: open.agent.change ?? undefined,
  }, BACKGROUND_CONTEXT);

  await botConversationName(open, forked.id, `Branch of ${source.name}`);
  await botChatOpen(deps, botTarget(deps, base), open, forked.id);
  deps.chatEvents.dispatchEvent(new Event(botToolKey(base)));

  return botConversationFound(deps, base, open, forked.id);
}
