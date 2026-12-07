import { defineDoc } from '@earendil-works/pi-durable';
import type { AttachmentDocument } from '../../types/attachment.types';

export const ATTACHMENT_ENTRY = 'miolo.attachment-message';
export const ATTACHMENT_FOLDER = '.attachments';
export const ATTACHMENT_RECORD = '.json';
export const ATTACHMENT_FILES = 'files';
export const ATTACHMENT_SEND_TOOL = 'file_send';
export const ATTACHMENT_BYTES_MAX = 10 * 1024 * 1024;

export const attachmentDocument = defineDoc<AttachmentDocument>({
  kind: 'miolo.attachments',
  version: 1,
  scope: 'conversation',
  history: 'latest',
  fork: 'initial',
  initial: () => ({ files: {} }),
  checkpointWhen: () => false,
});
