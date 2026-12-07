import { ConversationBusy } from '@earendil-works/pi-durable';
import { COLLABORATION, collaborationThreads } from './collaboration.constants';
import { collaborationAnswer, collaborationCopyAgent, collaborationPeerNote } from './collaboration.utils';
import type * as CollaborationTypes from '../../types/collaboration.types';
import type * as PiDurableTypes from '@earendil-works/pi-durable';

export async function collaborationActionDeliver(
  { harness }: CollaborationTypes.CollaborationHarnessDeps,
  { taskId, input, startedAt, placed, context }: CollaborationTypes.CollaborationDeliverParams,
): Promise<CollaborationTypes.CollaborationResult> {
  const recipient = await harness.conversation(input.recipientConversationId, context);
  const mainId = (await harness.root(context)).id;
  const isOwnThread = (await harness.snapshot(collaborationThreads, context))?.threads[String(input.recipientConversationId)]?.senderId === input.senderId;
  const isQueued = input.recipientConversationId !== mainId || input.threadName !== null;
  const deadline = input.mode === 'ask' ? startedAt + COLLABORATION.askMs : null;

  if (!recipient) {
    return { status: 'unanswered', reason: 'Recipient conversation is unavailable.' };
  }

  const draft: CollaborationTypes.CollaborationDraft = {
    type: 'input',
    content: `${collaborationPeerNote(input)}\n\n${input.message}`,
    requestId: `miolo.delivery:${input.requestId}`,
    entry: {
      kind: COLLABORATION.message,
      data: {
        from: input.senderName,
        text: input.message,
        fromBotId: input.senderId,
        toBotId: input.recipientId,
        deliveryId: taskId,
        hops: input.hops,
      },
    },
  };

  let isCopied = !isOwnThread;

  const collaborationWhenIdle = async (): Promise<PiDurableTypes.Submission | null> => {
    const idle = recipient.waitForIdle(context).then(() => true);
    const isIdle = deadline === null ? await idle : await Promise.race([idle, Bun.sleep(Math.max(0, deadline - Date.now())).then(() => false)]);

    if (!isIdle) {
      return null;
    }

    if (!isCopied) {
      isCopied = true;
      await harness.commit(async (tx) => collaborationCopyAgent(tx, mainId, input.recipientConversationId), context).catch(() => undefined);
    }

    try {
      return await recipient.submit({ ...draft, whenBusy: 'reject' }, context);
    } catch (error) {
      if (error instanceof ConversationBusy) {
        return collaborationWhenIdle();
      }

      throw error;
    }
  };

  const unanswered = { status: 'unanswered' as const, reason: `${input.recipientName} did not answer within ${COLLABORATION.askMs / 60_000} minutes; ask again later or use bot_message for long work.` };

  try {
    const submission = isQueued
      ? await collaborationWhenIdle()
      : await recipient.submit({ ...draft, whenBusy: input.mode === 'ask' ? 'reject' as const : 'followUp' as const }, context);

    if (!submission) {
      return unanswered;
    }

    placed();

    const waiting = submission.wait(context);

    waiting.catch(() => undefined);

    const settled = deadline === null
      ? await waiting
      : await Promise.race([waiting, Bun.sleep(Math.max(0, deadline - Date.now())).then(() => null)]);

    if (settled === null) {
      const withdrawn = await submission.abort(context);

      if (withdrawn === 'already_placed' && isOwnThread) {
        await recipient.abort(context);
      }

      return unanswered;
    }

    if (settled.status === 'done' && settled.type === 'input') {
      return {
        status: 'answered',
        answerId: settled.answer,
        text: await harness.commit(async (tx) => collaborationAnswer(tx, settled.answer), context),
      };
    }

    return { status: 'unanswered', reason: settled.status === 'unanswered' ? settled.reason : 'No answer was produced.' };
  } catch (error) {
    if (error instanceof ConversationBusy) {
      return { status: 'unanswered', reason: 'Recipient is busy; use bot_message to queue work.' };
    }

    throw error;
  }
}
