import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context';
import { botConversationList } from '../bot/bot-conversation.utils';
import { botOpen } from '../bot/bot.utils';
import { OUTSIDE_CONVERSATIONS } from './outside.constants';
import type * as BotTypes from '../../types/bot.types';
import type * as OutsideTypes from '../../types/outside.types';

export async function outsideBound(deps: BotTypes.BotServiceDeps, { agent, ...target }: OutsideTypes.OutsideTargetParams) {
  const open = await botOpen(deps, target);
  const bound = (await open.harness.snapshot(OUTSIDE_CONVERSATIONS, BACKGROUND_CONTEXT))?.chats[agent];
  const listed = await botConversationList(deps, target, open);

  return { open, conversationId: listed.some((conversation) => conversation.id === bound) ? bound ?? null : null };
}
