import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context';
import { Errors } from '@miolo/errors';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { attachmentDocument } from './attachment.constants';
import { attachmentPath, attachmentRecordRead } from './attachment.utils';
import type { AttachmentQueryParams } from '../../types/attachment.types';

export async function attachmentQueryRead({ target, open, attachmentId }: AttachmentQueryParams) {
  const conversationId = String(open.conversation.id);
  const doc = await open.harness.snapshot(attachmentDocument, open.conversation.id, BACKGROUND_CONTEXT);
  const attachment = doc?.files[attachmentId] ?? await attachmentRecordRead(target.dir, conversationId, attachmentId);
  const data = attachment ? await readFile(join(target.dir, attachmentPath(conversationId, attachment))).catch(() => null) : null;

  if (!attachment || !data) {
    throw new Errors.NOT_FOUND({ resource: 'attachment', resourceId: attachmentId });
  }

  return { ...attachment, data: data.toString('base64') };
}
