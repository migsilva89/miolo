import { Type } from 'typebox';
import { z } from 'zod';
import type { BotOpen, BotTarget } from './bot.types';
import type * as PiTypes from '@earendil-works/pi-durable';
import type { BotAttachment } from '@miolo/contracts';

export interface AttachmentDocument extends PiTypes.JsonObject {
  files: Record<string, BotAttachment>;
}

export interface AttachmentQueryParams {
  target: BotTarget;
  open: BotOpen;
  attachmentId: string;
}

export interface AttachmentWrite {
  dir: string;
  conversationId: string;
  name: string;
  mediaType: string;
  data: Buffer;
  by: string;
}

export const attachmentSendInput = z.object({ path: z.string().trim().min(1).max(1000) }).strict();

export const attachmentSendParameters = Type.Unsafe<z.infer<typeof attachmentSendInput>>(z.toJSONSchema(attachmentSendInput));
