import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context';
import { Errors } from '@miolo/errors';
import { collaborationThreadLinks, collaborationThreads } from '../collaboration/collaboration.constants';
import { collaborationBot, collaborationThreadIsOpen } from '../collaboration/collaboration.utils';
import { botQuestionAsking } from './bot-question.utils';
import { botToolKey } from './bot-tool.utils';
import { BOT_THREAD_SUMMARY } from './bot.constants';
import { botOpen } from './bot.utils';
import type * as BotTypes from '../../types/bot.types';
import type * as PiDurableTypes from '@earendil-works/pi-durable';
import type { BotConversation, BotThread, BotThreadTarget } from '@miolo/contracts';

function botThreadSide(id: string, name: string): BotThread['other'] {
  const cut = id.indexOf('/');

  return { instanceId: id.slice(0, cut), botId: id.slice(cut + 1), name };
}

function botThreadBusy(deps: BotTypes.BotServiceDeps, recipientId: string, conversationId: number) {
  return [...deps.talks.values()].some((talk) => talk.endedAt === null && talk.conversationId === conversationId && botToolKey(talk.to) === recipientId);
}

export async function botThreadList(deps: BotTypes.BotServiceDeps, target: BotTypes.BotTargetParams, open: BotTypes.BotOpen): Promise<BotThread[]> {
  const key = botToolKey(target);
  const self = botThreadSide(key, deps.find(target)?.name ?? target.botId);
  const received = (await open.harness.snapshot(collaborationThreads, BACKGROUND_CONTEXT))?.threads ?? {};
  const sent = (await open.harness.snapshot(collaborationThreadLinks, BACKGROUND_CONTEXT))?.links ?? {};
  const now = Date.now();

  const threads: BotThread[] = [
    ...Object.entries(received).map(([id, thread]) => ({
      conversationId: Number(id),
      name: thread.name,
      side: 'received' as const,
      self,
      other: botThreadSide(thread.senderId, thread.senderName),
      lastAt: thread.lastAt,
      busy: botThreadBusy(deps, key, Number(id)),
      archived: !collaborationThreadIsOpen(thread, now),
    })),
    ...Object.values(sent).map((link) => ({
      conversationId: link.conversationId,
      name: link.name,
      side: 'sent' as const,
      self,
      other: botThreadSide(link.recipientId, link.recipientName),
      lastAt: link.lastAt,
      busy: botThreadBusy(deps, link.recipientId, link.conversationId),
      archived: !collaborationThreadIsOpen(link, now),
    })),
  ];

  return threads.sort((left, right) => right.lastAt - left.lastAt);
}

export async function botThreadConversations(
  deps: BotTypes.BotServiceDeps,
  target: BotTypes.BotTargetParams,
  open: BotTypes.BotOpen,
): Promise<BotConversation[]> {
  const threads = await botThreadList(deps, target, open);

  return threads.flatMap((thread) => (thread.side === 'received' && (!thread.archived || botQuestionAsking(deps, { ...target, conversationId: thread.conversationId })) ? [{
    id: thread.conversationId,
    name: thread.name,
    isRoot: false,
    parentId: null,
    createdAt: thread.lastAt,
    busy: thread.busy,
    asking: false,
    openTodos: 0,
    thread: { other: thread.other },
  }] : []));
}

export async function botThreadChange(
  deps: BotTypes.BotServiceDeps,
  { conversationId, ...target }: BotThreadTarget,
  change: { name: string } | { archivedAt: number } | { archivedAt: null; lastAt: number } | { lastAt: number },
): Promise<void> {
  const recipient = await botOpen(deps, target);
  const recipientId = botToolKey(target);

  const senderId = await recipient.harness.commit(async (tx) => {
    const thread = new Map(Object.entries((await tx.doc(collaborationThreads)).threads)).get(String(conversationId));

    if (!thread) {
      throw new Errors.NOT_FOUND({ resource: 'thread', resourceId: conversationId });
    }

    Object.assign(thread, change);

    return thread.senderId;
  }, BACKGROUND_CONTEXT);

  const sender = await botOpen(deps, collaborationBot(deps, senderId).params).catch(() => null);

  await sender?.harness.commit(async (tx) => {
    const link = new Map(Object.entries((await tx.doc(collaborationThreadLinks)).links)).get(`${recipientId}:${conversationId}`);

    if (link) {
      Object.assign(link, change);
    }
  }, BACKGROUND_CONTEXT);
}

export async function botThreadSummary(deps: BotTypes.BotServiceDeps, { conversationId, ...target }: BotThreadTarget): Promise<void> {
  const open = await botOpen(deps, target);
  const isThread = Object.hasOwn((await open.harness.snapshot(collaborationThreads, BACKGROUND_CONTEXT))?.threads ?? {}, String(conversationId));
  // SAFETY: the id is checked against this bot's own thread list just above.
  const conversation = isThread ? await open.harness.conversation(conversationId as PiDurableTypes.ConversationId, BACKGROUND_CONTEXT) : undefined;

  if (!conversation) {
    throw new Errors.NOT_FOUND({ resource: 'thread', resourceId: conversationId });
  }

  await conversation.submit({
    type: 'input',
    content: BOT_THREAD_SUMMARY,
    whenBusy: 'followUp',
    requestId: `miolo.thread-summary:${conversationId}:${Date.now()}`,
  }, BACKGROUND_CONTEXT);
}

export async function botThreadTouch(deps: BotTypes.BotServiceDeps, target: BotThreadTarget): Promise<void> {
  const open = await botOpen(deps, target);
  const isThread = Object.hasOwn((await open.harness.snapshot(collaborationThreads, BACKGROUND_CONTEXT))?.threads ?? {}, String(target.conversationId));

  if (isThread) {
    await botThreadChange(deps, target, { lastAt: Date.now() });
  }
}
