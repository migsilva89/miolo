import { Errors } from '@miolo/errors';
import { PIN_MAX, pinDocument } from './pin.constants';
import type { PinSetParams } from '../../types/pin.types';
import type { EntryId, Tx } from '@earendil-works/pi-durable';

export async function pinSet(tx: Tx, { conversationId, entryId, isPinned }: PinSetParams): Promise<void> {
  // SAFETY: the entry is accepted only after its conversation matches the bot's conversation.
  const entry = await tx.entry(entryId as EntryId);

  if (entry?.conversationId !== conversationId) {
    throw new Errors.NOT_FOUND({ resource: 'entry', resourceId: entryId });
  }

  const doc = await tx.doc(pinDocument, conversationId);
  const others = doc.pins.filter((pinned) => pinned !== entryId);

  doc.pins = isPinned ? [entryId, ...others].slice(0, PIN_MAX) : others;
}
