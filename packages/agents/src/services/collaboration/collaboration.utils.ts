import { copyJson } from '@earendil-works/chord/json';
import { AgentDoc, AssistantEntry } from '@earendil-works/pi-durable';
import { Errors } from '@miolo/errors';
import { match } from 'ts-pattern';
import { botToolKey } from '../bot/bot-tool.utils';
import { BOT_CONVERSATIONS, BOT_ROOT_NAME } from '../bot/bot.constants';
import { COLLABORATION } from './collaboration.constants';
import type { BotServiceDeps } from '../../types/bot.types';
import type * as CollaborationTypes from '../../types/collaboration.types';
import type { ConversationId, EntryId, Tx } from '@earendil-works/pi-durable';

export function collaborationBot(deps: BotServiceDeps, botId: string) {
  const params = deps.all().find((bot) => botToolKey(bot) === botId);
  const target = params ? deps.find(params) : undefined;

  if (!params || !target) {
    throw new Errors.NOT_FOUND({ resource: 'bot', resourceId: botId });
  }

  return { params, target };
}

export async function collaborationAnswer(tx: Tx, answerId: EntryId) {
  const entry = await tx.entry(AssistantEntry, answerId);

  return (entry?.model ?? []).flatMap((message) => match(message)
    .with({ role: 'assistant' }, ({ content }) => content.flatMap((part) => (part.type === 'text' ? [part.text] : [])))
    .otherwise(() => [])).join('\n');
}

export function collaborationFailureNote(recipientName: string, reason: string) {
  return `[Your message to ${recipientName} failed: ${reason}] Tell the owner in one short sentence that you could not reach ${recipientName} and will try again, then send it once more. If it already failed twice, tell the owner and stop.`;
}

export function collaborationPeerNote({ senderName, hops, maxHops }: Pick<CollaborationTypes.CollaborationDeliveryInput, 'senderName' | 'hops' | 'maxHops'>) {
  const left = maxHops - hops;

  return left > 0
    ? `[Private message from ${senderName}. Answer this request yourself when you can. If another bot must help, you may forward it; ${left} more ${left === 1 ? 'hop is' : 'hops are'} left.]`
    : `[Private message from ${senderName}. Answer this request; it cannot be forwarded to another bot.]`;
}

export function collaborationOwnerNote(peerName: string | null) {
  const source = peerName ? `your private chat with ${peerName}` : 'a private chat with another bot';

  return `[You raised this from ${source}, which the owner cannot see. Tell the owner about it now, in your own words. Do not answer the other bot from here.]`;
}

function collaborationCut(text: string) {
  return text.length > COLLABORATION.talkNoteMax ? `${text.slice(0, COLLABORATION.talkNoteMax).trimEnd()}…` : text;
}

export function collaborationTalkNote({ senderName, threadName, message, answer, at }: CollaborationTypes.CollaborationTalkNoteParams) {
  const time = new Date(at).toISOString();
  const reply = answer === null ? 'You did not answer.' : `You answered: «${collaborationCut(answer)}»`;
  const thread = threadName === null ? '' : ` in the thread «${threadName}»`;

  return `[Private talk with ${senderName}${thread}, ended ${time}. This is a record for you, not a message to answer; the owner sees only that it happened.] ${senderName} asked: «${collaborationCut(message)}» ${reply}`;
}

export function collaborationTalkId(senderId: string, taskId: number) {
  return `${senderId}:${taskId}`;
}

export function collaborationTalkTask(deliveryId: string) {
  return Number(deliveryId.slice(deliveryId.lastIndexOf(':') + 1));
}

export function collaborationThreadLabel(recipientName: string, conversationId: number) {
  return `${recipientName}/t-${conversationId}`;
}

export function collaborationThreadNumber(thread: string): number | null {
  const found = /(?:^|\/)t-(\d+)$/.exec(thread.trim());

  return found ? Number(found[1]) : null;
}

export function collaborationThreadOwner(thread: string): string | null {
  return /^(.+)\/t-\d+$/.exec(thread.trim())?.[1]?.trim() ?? null;
}

export function collaborationEarlierName(senderName: string) {
  return `Earlier talks with ${senderName}`;
}

export function collaborationThreadIsOpen(thread: { archivedAt: number | null; lastAt: number }, now = Date.now()) {
  return thread.archivedAt === null && now - thread.lastAt < COLLABORATION.idleArchiveMs;
}

export async function collaborationCopyAgent(tx: Tx, mainId: ConversationId, targetId: ConversationId) {
  const source = copyJson(await tx.doc(AgentDoc, mainId));
  const target = await tx.doc(AgentDoc, targetId);

  Object.assign(target, Object.fromEntries(Object.keys(target).map((key) => [key, undefined])), source);
}

export function collaborationTidy(items: CollaborationTypes.CollaborationTidyItem[], now: number) {
  const newest = new Map<string, CollaborationTypes.CollaborationTidyItem>();

  for (const item of items) {
    const best = newest.get(item.group);

    if (item.thread.archivedAt === null && (!best || item.thread.lastAt > best.thread.lastAt)) {
      newest.set(item.group, item);
    }
  }

  for (const item of items) {
    if (item.thread.archivedAt === null && newest.get(item.group) !== item) {
      item.thread.archivedAt = now;
    }
  }
}

export async function collaborationJoin(
  tx: Tx,
  { thread, recipientName, mainConversationId }: Pick<CollaborationTypes.CollaborationTargetParams, 'thread' | 'recipientName' | 'mainConversationId'>,
  threads: Record<string, CollaborationTypes.CollaborationThread>,
): Promise<CollaborationTypes.CollaborationTargetResult> {
  const id = String(thread);
  const other = new Map(Object.entries(threads)).get(id);
  const owned = new Map(Object.entries((await tx.doc(BOT_CONVERSATIONS)).chats)).get(id);

  if (other && !collaborationThreadIsOpen(other)) {
    return { refusal: `Conversation t-${id} of ${recipientName} is archived; the owner can restore it.` };
  }

  const name = other?.name ?? owned?.name ?? (id === String(mainConversationId) ? BOT_ROOT_NAME : null);

  if (name === null) {
    return { refusal: `${recipientName} has no conversation t-${id}; see your open threads in bot_list, ask the owner for the id, or give a title to open a new thread.` };
  }

  // SAFETY: the id is the recipient's main conversation, one of its owner's conversations or one of its threads, checked just above.
  return { refusal: null, conversationId: Number(id) as ConversationId, threadName: name, isJoined: true };
}
