import { collaborationQueryOrigin } from './collaboration-query.origin';
import { COLLABORATION, collaborationPrivateContext } from './collaboration.constants';
import { collaborationOwnerNote } from './collaboration.utils';
import type { CollaborationNotifyCall, CollaborationToolDeps } from '../../types/collaboration.types';

export async function collaborationActionNotify(deps: CollaborationToolDeps, { input, api, context }: CollaborationNotifyCall) {
  const mainConversationId = deps.open().conversation.id;

  if (mainConversationId === api.conversationId) {
    return { output: [{ type: 'text' as const, text: 'You are already in your main chat with the owner; reply here instead.' }] };
  }

  const hops = await collaborationQueryOrigin(api, context);

  if (!Number.isFinite(hops)) {
    return { isError: true, output: [{ type: 'text' as const, text: 'Only a chat that started from a message can notify the owner.' }] };
  }

  const metadata = await api.snapshot(collaborationPrivateContext, api.conversationId, context);
  const peerName = metadata?.senderName ?? null;
  const main = await api.conversation(mainConversationId, context);

  await main?.submit({
    type: 'input',
    content: `${collaborationOwnerNote(peerName)}\n\n${input.message}`,
    whenBusy: 'followUp',
    requestId: `miolo.owner-note:${api.conversationId}:${api.taskId}`,
    entry: {
      kind: COLLABORATION.note,
      data: {
        from: peerName ? `your chat with ${peerName}` : 'a chat with another bot',
        text: input.message,
        peerBotId: metadata?.senderId ?? null,
        conversationId: api.conversationId,
        hops,
      },
    },
  }, context);

  return { output: [{ type: 'text' as const, text: 'Sent to your main chat; you will tell the owner there. Carry on here.' }] };
}
