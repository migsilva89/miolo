import { collaborationActionMigrate } from './collaboration-action.migrate';
import { collaborationPrivateContext, collaborationThreads } from './collaboration.constants';
import { collaborationCopyAgent, collaborationJoin, collaborationThreadIsOpen } from './collaboration.utils';
import type { CollaborationHarnessDeps, CollaborationTargetParams, CollaborationTargetResult } from '../../types/collaboration.types';
import type * as PiDurableTypes from '@earendil-works/pi-durable';

export async function collaborationActionTarget(
  { harness }: CollaborationHarnessDeps,
  { context, ...params }: CollaborationTargetParams,
): Promise<CollaborationTargetResult> {
  return harness.commit(async (tx): Promise<CollaborationTargetResult> => {
    if (params.target === 'existing') {
      return { refusal: null, conversationId: params.mainConversationId, threadName: null, isJoined: false };
    }

    await collaborationActionMigrate(tx);

    const doc = await tx.doc(collaborationThreads);
    const now = Date.now();
    const mine = Object.entries(doc.threads).filter(([, thread]) => thread.senderId === params.senderId);

    for (const [, thread] of mine) {
      if (thread.archivedAt === null && !collaborationThreadIsOpen(thread, now)) {
        thread.archivedAt = now;
      }
    }

    const retried = mine.find(([, thread]) => thread.requestId === params.requestId);

    if (retried) {
      // SAFETY: the key is a conversation this bot created for the same request, before a retry.
      return { refusal: null, conversationId: Number(retried[0]) as PiDurableTypes.ConversationId, threadName: retried[1].name, isJoined: false };
    }

    if (params.thread !== null) {
      const found = mine.find(([id]) => id === String(params.thread))?.[1];

      if (!found) {
        return collaborationJoin(tx, params, doc.threads);
      }

      if (found.archivedAt !== null) {
        return { refusal: `Thread t-${params.thread} with ${params.recipientName} is archived; give a title to open a new thread.`, archived: params.thread };
      }

      found.lastAt = now;

      // SAFETY: the id is a key of this bot's own thread list, checked just above.
      return { refusal: null, conversationId: params.thread as PiDurableTypes.ConversationId, threadName: found.name, isJoined: false };
    }

    if (params.title === '') {
      const latest = mine
        .filter(([, thread]) => thread.archivedAt === null)
        .sort(([, left], [, right]) => right.lastAt - left.lastAt)
        .at(0);

      if (!latest) {
        return { refusal: `You have no open thread with ${params.recipientName}; give a short title to open one.` };
      }

      latest[1].lastAt = now;

      // SAFETY: the key is one of this bot's own threads with this sender, picked just above.
      return { refusal: null, conversationId: Number(latest[0]) as PiDurableTypes.ConversationId, threadName: latest[1].name, isJoined: false };
    }

    const conversation = await tx.createConversation({ ownership: { kind: 'ownerless' } });
    const metadata = await tx.doc(collaborationPrivateContext, conversation.id);

    Object.assign(metadata, {
      senderId: params.senderId,
      senderName: params.senderName,
      createdAt: now,
    });

    doc.threads[String(conversation.id)] = {
      senderId: params.senderId,
      senderName: params.senderName,
      name: params.title,
      createdAt: now,
      lastAt: now,
      archivedAt: null,
      requestId: params.requestId,
    };

    await collaborationCopyAgent(tx, params.mainConversationId, conversation.id);

    return { refusal: null, conversationId: conversation.id, threadName: params.title, isJoined: false };
  }, context);
}
