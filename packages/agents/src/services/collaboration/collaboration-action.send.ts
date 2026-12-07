import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context';
import { Errors } from '@miolo/errors';
import { collaborationDeliveryTarget } from '../../types/collaboration.types';
import { botToolKey } from '../bot/bot-tool.utils';
import { collaborationActionTarget } from './collaboration-action.target';
import { collaborationQueryOrigin } from './collaboration-query.origin';
import { collaborationQueryRecipient } from './collaboration-query.recipient';
import { COLLABORATION, COLLABORATION_OPEN, collaborationCall, collaborationStore, collaborationThreadLinks } from './collaboration.constants';
import { collaborationFailureNote, collaborationThreadLabel, collaborationThreadNumber, collaborationThreadOwner } from './collaboration.utils';
import type { CollaborationSendCall, CollaborationToolDeps } from '../../types/collaboration.types';

export async function collaborationActionSend(deps: CollaborationToolDeps, call: CollaborationSendCall) {
  const { input: params, api, context } = call;

  const saved = await api.snapshot(collaborationCall, api.taskId, context);
  const started = saved?.deliveryId ? { refusal: null, deliveryId: saved.deliveryId } : await collaborationStart();

  if (started.refusal !== null) {
    return collaborationText(started.refusal, true);
  }

  const delivery = await api.getTask(started.deliveryId, context);
  const target = collaborationDeliveryTarget.safeParse(delivery?.input);

  if (!target.success) {
    throw new Errors.INTERNAL_ERROR({ internal: 'Bot delivery target is unavailable.' });
  }

  await api.details({
    deliveryId: started.deliveryId,
    recipientId: params.botId,
    recipientConversationId: target.data.recipientConversationId,
    threadName: target.data.threadName,
  }, context);

  const thread = target.data.threadName === null
    ? ''
    : `[thread ${collaborationThreadLabel(target.data.recipientName, target.data.recipientConversationId)} · ${target.data.threadName}]\n\n`;

  if (params.mode === 'send') {
    return collaborationText(`${thread}Message accepted. The reply will arrive in this conversation.`);
  }

  const { outcome } = (await api.waitForTask(started.deliveryId, context)).state;

  if (outcome.status === 'completed' && outcome.result.status === 'answered') {
    return collaborationText(`${thread}${outcome.result.text}`);
  }

  if (outcome.status === 'completed' && outcome.result.status === 'unanswered') {
    return collaborationText(collaborationFailureNote(target.data.recipientName, outcome.result.reason), true);
  }

  if (outcome.status === 'aborted') {
    return collaborationText(`The talk with ${target.data.recipientName} was stopped before it answered. Do not ask again unless the owner asks you to.`, true);
  }

  return collaborationText('Bot delivery did not complete.', true);

  async function collaborationStart() {
    const isPrivate = (params.context ?? 'private') === 'private';
    const threadNumber = isPrivate && params.thread !== undefined ? collaborationThreadNumber(params.thread) : null;
    const title = params.title?.trim() ?? '';

    if (isPrivate && params.thread !== undefined && threadNumber === null) {
      return { refusal: `"${params.thread}" is not a thread id; it looks like t-845 (from bot_list, bot_threads or the owner).` };
    }

    const hops = await collaborationQueryOrigin(api, context);
    const senderId = botToolKey(deps.target);

    const policy = collaborationQueryRecipient(deps.bots, {
      senderId,
      recipientId: params.botId,
      hops,
    });

    if (policy.refusal !== null) {
      return { refusal: policy.refusal };
    }

    const owner = isPrivate && params.thread !== undefined ? collaborationThreadOwner(params.thread) : null;

    if (owner !== null && owner.toLowerCase() !== policy.recipient.name.toLowerCase()) {
      return { refusal: `${params.thread} is a conversation of ${owner}, not of ${policy.recipient.name}; send it to ${owner}, or leave thread out.` };
    }

    const recipientHarness = await deps.harness(policy.recipient.params);

    const senderStoreId = await api.commit(async (tx) => {
      const store = await tx.doc(collaborationStore);

      store.storeId ??= crypto.randomUUID();

      return store.storeId;
    }, context);

    const targeted = await collaborationActionTarget({ harness: recipientHarness }, {
      mainConversationId: (await recipientHarness.root(BACKGROUND_CONTEXT)).id,
      senderId,
      senderName: policy.sender.name,
      recipientId: policy.recipient.id,
      recipientName: policy.recipient.name,
      target: params.context ?? 'private',
      thread: threadNumber,
      title,
      requestId: `${senderStoreId}:${api.taskId}`,
      context,
    });

    if (targeted.refusal !== null) {
      const archived = targeted.archived;

      if (archived !== undefined) {
        await api.commit(async (tx) => {
          const link = new Map(Object.entries((await tx.doc(collaborationThreadLinks)).links)).get(`${policy.recipient.id}:${archived}`);

          if (link) {
            link.archivedAt ??= Date.now();
          }
        }, context);
      }

      return { refusal: targeted.refusal };
    }

    const { conversationId: recipientConversationId, threadName, isJoined } = targeted;

    const deliveryId = await api.commit(async (tx) => {
      const record = await tx.doc(collaborationCall, api.taskId);

      if (record.deliveryId !== null) {
        return record.deliveryId;
      }

      if (threadName !== null && !isJoined) {
        const links = await tx.doc(collaborationThreadLinks);

        links.links[`${policy.recipient.id}:${recipientConversationId}`] = {
          recipientId: policy.recipient.id,
          recipientName: policy.recipient.name,
          conversationId: recipientConversationId,
          name: threadName,
          lastAt: Date.now(),
          archivedAt: null,
        };
      }

      const pages = await Promise.all(COLLABORATION_OPEN.map(async (status) => tx.scanTasks({
        conversationId: api.conversationId,
        kind: COLLABORATION.delivery,
        status,
      }, policy.maxPending)));

      if (pages.flatMap((page) => page.items).length >= policy.maxPending) {
        throw new Errors.CONFLICT({ internal: 'Too many pending bot deliveries.' });
      }

      const ownership = params.mode === 'ask'
        ? { ownership: { kind: 'task' as const, taskId: api.taskId } }
        : { ownership: { kind: 'conversation' as const }, background: true };

      record.deliveryId = await tx.createTask(deps.delivery, {
        requestId: `${senderStoreId}:${api.taskId}`,
        hops: hops + 1,
        maxHops: policy.maxHops,
        senderId,
        senderName: policy.sender.name,
        recipientId: policy.recipient.id,
        recipientName: policy.recipient.name,
        recipientConversationId,
        message: params.message,
        mode: params.mode,
        threadName,
      }, ownership);

      return record.deliveryId;
    }, context);

    return { refusal: null, deliveryId };
  }

  function collaborationText(text: string, isError = false) {
    const reply = { output: [{ type: 'text' as const, text }] };

    return isError ? { ...reply, isError } : reply;
  }
}
