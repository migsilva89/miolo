import { ATTACHMENT_ENTRY } from '../attachment/attachment.constants';
import { BOT_WORKFLOW_MESSAGE } from '../bot/bot.constants';
import { ROUTINE } from '../routine/routine.constants';
import { COLLABORATION_KINDS } from './collaboration.constants';
import type { CollaborationEntriesRead } from '../../types/collaboration.types';
import type { Cursor, EntryRecord } from '@earendil-works/pi-durable';

export async function collaborationQueryInput(read: CollaborationEntriesRead, cursor?: Cursor): Promise<EntryRecord | undefined> {
  const page = await read(cursor);

  const input = page.items.find((entry) => entry.kind === 'pi.user' || entry.kind === ATTACHMENT_ENTRY || entry.kind === ROUTINE.message || entry.kind === ROUTINE.proposal
    || entry.kind === BOT_WORKFLOW_MESSAGE || COLLABORATION_KINDS.has(entry.kind));

  return input ?? (page.next ? collaborationQueryInput(read, page.next) : undefined);
}
