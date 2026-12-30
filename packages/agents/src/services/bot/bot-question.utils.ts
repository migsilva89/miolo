import { ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable';
import { botConversationIsOwners, botConversationIsThread } from './bot-conversation.utils';
import { botToolKey } from './bot-tool.utils';
import { BOT_TALK } from './bot.constants';
import type * as BotTypes from '../../types/bot.types';
import type { ConversationId, Tx } from '@earendil-works/pi-durable';
import type { BotQuestion } from '@miolo/contracts';

function botQuestionChanged(deps: BotTypes.BotServiceDeps, target: BotTypes.BotTarget, key: string) {
  deps.chatEvents.dispatchEvent(new Event(key));
  deps.chatEvents.dispatchEvent(new Event(BOT_TALK.event));
  deps.onBusy(target);
}

export async function botQuestionChat(tx: Tx, conversationId: ConversationId): Promise<ConversationId> {
  const record = await tx.conversation(conversationId);

  if (record?.owner) {
    return botQuestionChat(tx, record.owner.conversationId);
  }

  const isShown = await botConversationIsOwners(tx, conversationId) || await botConversationIsThread(tx, conversationId);

  return isShown ? conversationId : ROOT_CONVERSATION_ID;
}

export function botQuestionShow(deps: BotTypes.BotServiceDeps, target: BotTypes.BotTarget, shown: Omit<BotTypes.BotQuestionWait, 'since'>) {
  const key = botToolKey(target);
  const kept = (deps.questions.get(key) ?? []).filter((wait) => wait.question.id !== shown.question.id);

  deps.questions.set(key, [...kept, { ...shown, since: Date.now() }]);
  botQuestionChanged(deps, target, key);
}

export function botQuestionHide(deps: BotTypes.BotServiceDeps, target: BotTypes.BotTarget, questionId: number) {
  const key = botToolKey(target);
  const kept = (deps.questions.get(key) ?? []).filter((wait) => wait.question.id !== questionId);

  if (kept.length > 0) {
    deps.questions.set(key, kept);
  } else {
    deps.questions.delete(key);
  }

  botQuestionChanged(deps, target, key);
}

export function botQuestionList(deps: BotTypes.BotServiceDeps, target: BotTypes.BotTargetParams): BotTypes.BotQuestionWait[] {
  const conversationId = target.conversationId ?? ROOT_CONVERSATION_ID;

  return (deps.questions.get(botToolKey(target)) ?? []).filter((wait) => wait.conversationId === conversationId);
}

export function botQuestionAsking(deps: BotTypes.BotServiceDeps, target: BotTypes.BotTargetParams): boolean {
  return botQuestionList(deps, target).length > 0;
}

export function botQuestionFind(deps: BotTypes.BotServiceDeps, target: BotTypes.BotTargetParams, questionId: number): BotQuestion | undefined {
  return deps.questions.get(botToolKey(target))?.find((wait) => wait.question.id === questionId)?.question;
}

export function botQuestionFirst(deps: BotTypes.BotServiceDeps, target: BotTypes.BotTargetParams): BotQuestion | null {
  return botQuestionList(deps, target).at(0)?.question ?? null;
}
