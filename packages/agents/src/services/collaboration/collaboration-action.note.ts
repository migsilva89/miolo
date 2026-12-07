import { COLLABORATION } from './collaboration.constants';
import { collaborationTalkId, collaborationTalkNote } from './collaboration.utils';
import type * as CollaborationTypes from '../../types/collaboration.types';

export async function collaborationActionNote(
  { harness }: CollaborationTypes.CollaborationHarnessDeps,
  { taskId, input, result, context }: CollaborationTypes.CollaborationNoteParams,
) {
  const main = await harness.root(context);

  if (main.id === input.recipientConversationId) {
    return;
  }

  const conversation = await harness.conversation(main.id, context);
  const answer = result.status === 'answered' ? result.text : null;
  const at = Date.now();

  const text = collaborationTalkNote({
    senderName: input.senderName,
    threadName: input.threadName,
    message: input.message,
    answer,
    at,
  });

  await conversation?.submit({
    type: 'write',
    requestId: `miolo.talk-note:${taskId}`,
    entry: {
      kind: COLLABORATION.talkNote,
      model: [{ role: 'user', content: [{ type: 'text', text }], timestamp: at }],
      data: {
        deliveryId: collaborationTalkId(input.senderId, taskId),
        conversationId: input.recipientConversationId,
        fromId: input.senderId,
        fromName: input.senderName,
        toId: input.recipientId,
        toName: input.recipientName,
        asked: input.message,
        answer,
        threadName: input.threadName,
      },
    },
  }, context);
}
