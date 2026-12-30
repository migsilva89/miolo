import { botQuestionAsking } from './bot-question.utils';
import { BOT_TALK } from './bot.constants';
import type * as BotTypes from '../../types/bot.types';
import type { BotTalk } from '@miolo/contracts';

export function botTalkStoreList(deps: BotTypes.BotServiceDeps): BotTalk[] {
  const now = Date.now();

  for (const [id, talk] of deps.talks) {
    if (talk.endedAt !== null && now - talk.endedAt > BOT_TALK.keepMs) {
      deps.talks.delete(id);
    }
  }

  return [...deps.talks.values()]
    .map((talk) => ({ ...talk, asking: talk.endedAt === null && botQuestionAsking(deps, { ...talk.to, conversationId: talk.conversationId }) }))
    .sort((left, right) => left.startedAt - right.startedAt);
}

export function botTalkStoreSet(deps: BotTypes.BotServiceDeps, talk: BotTalk): void {
  deps.talks.set(talk.deliveryId, talk);
  deps.chatEvents.dispatchEvent(new Event(BOT_TALK.event));
}
