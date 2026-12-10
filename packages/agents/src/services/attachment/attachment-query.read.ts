import { Errors } from '@miolo/errors';
import { readFile } from 'node:fs/promises';
import { attachmentQueryFile } from './attachment-query.file';
import type { AttachmentQueryParams } from '../../types/attachment.types';

export async function attachmentQueryRead(params: AttachmentQueryParams) {
  const { attachment, path } = await attachmentQueryFile(params);
  const data = await readFile(path).catch(() => null);

  if (!data) {
    throw new Errors.NOT_FOUND({ resource: 'attachment', resourceId: params.attachmentId });
  }

  return { ...attachment, data: data.toString('base64') };
}
