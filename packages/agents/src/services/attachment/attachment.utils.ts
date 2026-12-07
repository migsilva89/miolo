import { botAttachment, mediaRecord } from '@miolo/contracts';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { ATTACHMENT_FOLDER, ATTACHMENT_RECORD } from './attachment.constants';
import type { AttachmentWrite } from '../../types/attachment.types';
import type { BotAttachment } from '@miolo/contracts';

function attachmentName(name: string): string {
  const candidate = basename(name).replace(/[^\p{L}\p{N}._ -]/gu, '_');

  return candidate && candidate !== '.' && candidate !== '..' ? candidate : 'attachment';
}

export function attachmentPath(conversationId: string, attachment: Pick<BotAttachment, 'id' | 'name'>): string {
  return join(ATTACHMENT_FOLDER, conversationId, attachment.id, attachment.name);
}

export async function attachmentWrite({ dir, conversationId, name, mediaType, data, by }: AttachmentWrite): Promise<BotAttachment> {
  const attachment = { id: crypto.randomUUID(), name: attachmentName(name), mediaType, size: data.length };
  const folder = join(dir, ATTACHMENT_FOLDER, conversationId);

  await mkdir(join(folder, attachment.id), { recursive: true, mode: 0o700 });
  await writeFile(join(folder, attachment.id, attachment.name), data, { mode: 0o600 });
  await writeFile(join(folder, `${attachment.id}${ATTACHMENT_RECORD}`), JSON.stringify(mediaRecord.parse({
    ...attachment,
    by,
    at: Date.now(),
  })), { mode: 0o600 });

  return attachment;
}

export async function attachmentRecordRead(dir: string, conversationId: string, attachmentId: string): Promise<BotAttachment | null> {
  const text = await readFile(join(dir, ATTACHMENT_FOLDER, conversationId, `${attachmentId}${ATTACHMENT_RECORD}`), 'utf8').catch(() => null);

  if (text === null) {
    return null;
  }

  const parsed = botAttachment.safeParse(JSON.parse(text));

  return parsed.success ? parsed.data : null;
}
