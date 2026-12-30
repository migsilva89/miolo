import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context';
import { ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable';
import { Errors } from '@miolo/errors';
import { collaborationThreads } from '../collaboration/collaboration.constants';
import { todoDocument } from '../todo/todo.constants';
import { botToolChatKey } from './bot-tool.utils';
import { BOT_CONVERSATIONS, BOT_ROOT_NAME } from './bot.constants';
import type * as BotTypes from '../../types/bot.types';
import type * as PiDurableTypes from '@earendil-works/pi-durable';
import type { BotConversation } from '@miolo/contracts';

export async function botConversationIsOwners(tx: PiDurableTypes.Tx, conversationId: number): Promise<boolean> {
  return conversationId === ROOT_CONVERSATION_ID || Object.hasOwn((await tx.doc(BOT_CONVERSATIONS)).chats, String(conversationId));
}

export async function botConversationIsThread(tx: PiDurableTypes.Tx, conversationId: number): Promise<boolean> {
  return Object.hasOwn((await tx.doc(collaborationThreads)).threads, String(conversationId));
}

export async function botConversationRecords(harness: PiDurableTypes.Harness): Promise<PiDurableTypes.ConversationRecord[]> {
  return harness.commit(async (tx) => {
    const ids = [ROOT_CONVERSATION_ID, ...Object.keys((await tx.doc(BOT_CONVERSATIONS)).chats).map(Number)];
    // SAFETY: the ids are the root and the conversations this bot created for the owner, stored as keys by botConversationName.
    const records = await Promise.all([...new Set(ids)].map(async (id) => tx.conversation(id as PiDurableTypes.ConversationId)));

    return records.flatMap((record) => (record ? [record] : [])).sort((left, right) => left.id - right.id);
  }, BACKGROUND_CONTEXT);
}

async function botConversationOpenTodos(harness: PiDurableTypes.Harness, ids: PiDurableTypes.ConversationId[]): Promise<Map<number, number>> {
  const counts = await Promise.all(ids.map(async (id): Promise<[number, number]> => [
    id,
    ((await harness.snapshot(todoDocument, id, BACKGROUND_CONTEXT))?.todos ?? []).filter((todo) => !todo.isDone).length,
  ]));

  return new Map(counts);
}

export async function botConversationList(deps: BotTypes.BotServiceDeps, target: BotTypes.BotTargetParams, open: BotTypes.BotOpen): Promise<BotConversation[]> {
  const records = await botConversationRecords(open.harness);
  const doc = await open.harness.snapshot(BOT_CONVERSATIONS, BACKGROUND_CONTEXT);
  const names = new Map(Object.entries(doc?.chats ?? {}));
  const order = doc?.order ?? [];
  const counts = await botConversationOpenTodos(open.harness, records.map((record) => record.id));

  const conversations = records.map((record, index) => {
    const named = names.get(String(record.id));
    const isRoot = record.id === open.root.id;

    return {
      id: record.id,
      name: named?.name ?? (isRoot ? BOT_ROOT_NAME : `Conversation ${index + 1}`),
      isRoot,
      parentId: record.parent?.conversationId ?? null,
      createdAt: named?.createdAt ?? 0,
      busy: deps.busy.has(botToolChatKey(target, record.id)),
      asking: false,
      openTodos: counts.get(record.id) ?? 0,
      thread: null,
    };
  });

  return botConversationSorted(conversations, order);
}

function botConversationSorted(conversations: BotConversation[], order: number[]): BotConversation[] {
  const botConversationRank = (id: number) => {
    const at = order.indexOf(id);

    return at === -1 ? order.length : at;
  };

  return [...conversations].sort((left, right) => botConversationRank(left.id) - botConversationRank(right.id));
}

export async function botConversationOrder(open: BotTypes.BotOpen, order: number[]) {
  await open.harness.commit(async (tx) => {
    const doc = await tx.doc(BOT_CONVERSATIONS);

    doc.order = [...new Set(order)];
  }, BACKGROUND_CONTEXT);
}

export async function botConversationForget(open: BotTypes.BotOpen, conversationId: number) {
  await open.harness.commit(async (tx) => {
    const doc = await tx.doc(BOT_CONVERSATIONS);

    const closing = new Map(Object.entries(doc.chats)).get(String(conversationId));

    doc.chats = Object.fromEntries(Object.entries(doc.chats).filter(([id]) => id !== String(conversationId)));

    if (closing) {
      doc.closed = { ...doc.closed, [String(conversationId)]: { name: closing.name, closedAt: Date.now() } };
    }
  }, BACKGROUND_CONTEXT);
}

export async function botConversationName(open: BotTypes.BotOpen, conversationId: number, name: string) {
  await open.harness.commit(async (tx) => {
    const doc = await tx.doc(BOT_CONVERSATIONS);
    const createdAt = new Map(Object.entries(doc.chats)).get(String(conversationId))?.createdAt ?? Date.now();

    doc.chats[String(conversationId)] = { name, createdAt };
  }, BACKGROUND_CONTEXT);
}

export async function botConversationFound(
  deps: BotTypes.BotServiceDeps,
  target: BotTypes.BotTargetParams,
  open: BotTypes.BotOpen,
  conversationId: number,
): Promise<BotConversation> {
  const found = (await botConversationList(deps, target, open)).find((conversation) => conversation.id === conversationId);

  if (!found) {
    throw new Errors.NOT_FOUND({ resource: 'conversation', resourceId: conversationId });
  }

  return found;
}

export async function botConversationOthers(harness: PiDurableTypes.Harness, conversationId: number): Promise<{ id: number; name: string; open: number }[]> {
  const records = (await botConversationRecords(harness)).filter((record) => record.id !== conversationId);
  const names = new Map(Object.entries((await harness.snapshot(BOT_CONVERSATIONS, BACKGROUND_CONTEXT))?.chats ?? {}));
  const counts = await botConversationOpenTodos(harness, records.map((record) => record.id));

  return records
    .map((record) => ({
      id: record.id,
      name: names.get(String(record.id))?.name ?? (record.id === ROOT_CONVERSATION_ID ? BOT_ROOT_NAME : `Conversation ${record.id}`),
      open: counts.get(record.id) ?? 0,
    }))
    .filter((other) => other.open > 0);
}
