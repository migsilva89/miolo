import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context';
import { LiveDoc } from '@earendil-works/pi-durable';
import { botAttachmentMessage } from '@miolo/contracts';
import { ATTACHMENT_ENTRY } from '../attachment/attachment.constants';
import type * as BotTypes from '../../types/bot.types';
import type * as PiDurableTypes from '@earendil-works/pi-durable';
import type * as ContractsTypes from '@miolo/contracts';

export function botQueueItems(view: PiDurableTypes.ConversationView): ContractsTypes.BotQueued[] {
  // SAFETY: 'pi.inbox' is pi-durable's own InboxDoc, whose committed value is always an InboxState.
  const inbox = view.docs['pi.inbox'] as PiDurableTypes.InboxState | undefined;

  return (inbox?.items ?? []).flatMap((item) => {
    if (item.mode === 'write' || item.entry?.kind !== ATTACHMENT_ENTRY) {
      return [];
    }

    const sent = botAttachmentMessage.safeParse(item.entry.data);

    return sent.success ? [{ id: Number(item.id), text: sent.data.text || sent.data.attachments.map((file) => file.name).join(', '), mode: item.mode }] : [];
  });
}

export async function botQueueInterrupt(open: Pick<BotTypes.BotOpen, 'harness' | 'conversation'>) {
  const live = await open.harness.snapshot(LiveDoc, open.conversation.id, BACKGROUND_CONTEXT);

  if (live?.run) {
    await open.harness.abortTask(live.run.taskId, BACKGROUND_CONTEXT);
    await open.harness.waitForTask(live.run.taskId, BACKGROUND_CONTEXT);
  }
}
