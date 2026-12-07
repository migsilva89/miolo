import { z } from 'zod';

export const UPDATE_EVENT = 'miolo-update';

export const UPDATE_RELEASES_REPOSITORY = 'migsilva89/miolo-releases';

export const UPDATE_NOTES_START = '<!-- whats-new -->';

export const UPDATE_NOTES_END = '<!-- /whats-new -->';

export const updateAskMessage = z.object({ updateAsk: z.literal(true) });

export const updateApplyMessage = z.object({ updateApply: z.literal(true) });

export const updateNote = z.object({
  version: z.string().min(1).max(40),
  headlines: z.array(z.string().min(1).max(300)).max(20),
});

export const updateReady = z.object({
  version: z.string().min(1).max(40),
  notes: z.array(updateNote).max(10),
});

export type UpdateAskMessage = z.infer<typeof updateAskMessage>;
export type UpdateNote = z.infer<typeof updateNote>;
export type UpdateApplyMessage = z.infer<typeof updateApplyMessage>;
