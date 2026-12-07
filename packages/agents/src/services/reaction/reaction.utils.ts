import { Errors } from '@miolo/errors';
import { reactionDocument } from './reaction.constants';
import type { ReactionSetParams } from '../../types/reaction.types';
import type { EntryId, Tx } from '@earendil-works/pi-durable';

export async function reactionToggle(tx: Tx, { conversationId, entryId, emoji, isPresent }: ReactionSetParams) {
  // SAFETY: the entry is accepted only after its conversation matches the bot's conversation.
  const entry = await tx.entry(entryId as EntryId);

  if (entry?.conversationId !== conversationId) {
    throw new Errors.NOT_FOUND({ resource: 'entry', resourceId: entryId });
  }

  const doc = await tx.doc(reactionDocument, conversationId);
  const current = doc.reactions[String(entryId)] ?? [];
  const hasEmoji = current.includes(emoji);

  if (isPresent && !hasEmoji) {
    doc.reactions[String(entryId)] = [...current, emoji];
  } else if (!isPresent && hasEmoji) {
    doc.reactions[String(entryId)] = current.filter((value) => value !== emoji);
  }
}
