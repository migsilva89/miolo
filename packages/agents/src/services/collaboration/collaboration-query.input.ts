import { ATTACHMENT_ENTRY } from '../attachment/attachment.constants';
import { BOT_WORKFLOW_MESSAGE } from '../bot/bot.constants';
import { QUESTION_OWNER_ANSWER } from '../question/question.constants';
import { ROUTINE } from '../routine/routine.constants';
import { COLLABORATION_KINDS } from './collaboration.constants';
import type { CollaborationEntriesRead, CollaborationInputScan } from '../../types/collaboration.types';
import type { EntryRecord } from '@earendil-works/pi-durable';

export async function collaborationQueryInput(read: CollaborationEntriesRead, scan: CollaborationInputScan = {}): Promise<EntryRecord | undefined> {
  const { cursor, isOwnerAnswerInput = false } = scan;

  const page = await read(cursor);

  const input = page.items.find((entry) => entry.kind === 'pi.user' || entry.kind === ATTACHMENT_ENTRY || entry.kind === ROUTINE.message || entry.kind === ROUTINE.proposal
    || entry.kind === BOT_WORKFLOW_MESSAGE || COLLABORATION_KINDS.has(entry.kind) || (isOwnerAnswerInput && entry.kind === QUESTION_OWNER_ANSWER));

  return input ?? (page.next ? collaborationQueryInput(read, { cursor: page.next, isOwnerAnswerInput }) : undefined);
}
