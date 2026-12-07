import { z } from 'zod';
import { shortcutKeys } from './shortcut.types';

export const NOTE_BODY_MAX = 200_000;

export const noteSummary = z.object({
  id: z.uuid(),
  title: z.string(),
  excerpt: z.string(),
  isPinned: z.boolean(),
  createdAt: z.number(),
  updatedAt: z.number(),
  deletedAt: z.number().nullable(),
  addedBy: z.string().nullable(),
});

export const note = noteSummary.extend({ body: z.string() });

export const noteList = z.array(noteSummary);

export const noteListInput = z.object({ query: z.string().trim().max(200) });

export const noteTarget = z.object({ noteId: z.uuid() });

export const noteSaveInput = z.object({
  id: z.uuid().nullable(),
  body: z.string().max(NOTE_BODY_MAX),
});

export const notePinInput = noteTarget.extend({ isPinned: z.boolean() });

export const noteChangeResult = z.void();

export const NOTE_FILES_PATH = '/notes/files';

export const NOTE_IMAGE_MAX_BYTES = 10 * 1024 * 1024;

export const noteImageType = z.enum(['image/png', 'image/jpeg', 'image/gif', 'image/webp']);

export const noteImageInput = z.object({
  noteId: z.uuid(),
  type: noteImageType,
  data: z.base64().max(Math.ceil(NOTE_IMAGE_MAX_BYTES / 3) * 4),
});

export const noteImage = z.object({ path: z.string() });

export const NOTE_QUICK_PATH = '/quick-note';

export const NOTE_QUICK_EVENT = 'miolo-quick-note';

export const NOTE_QUICK_SHORTCUT = { mac: 'Option+Shift+N', other: 'Alt+Shift+N' } as const;

export const noteQuickSettings = z.object({
  on: z.boolean().default(true),
  shortcut: shortcutKeys.nullable().default(null).catch(null),
});

export const noteQuickChange = z.object({
  on: z.boolean(),
  shortcut: shortcutKeys.nullable(),
}).partial();

export const noteQuickMessage = z.object({
  quickNote: z.discriminatedUnion('do', [
    z.object({ do: z.literal('settings'), settings: noteQuickSettings }),
    z.object({ do: z.literal('close') }),
  ]),
});

export type Note = z.infer<typeof note>;
export type NoteSummary = z.infer<typeof noteSummary>;
export type NoteListInput = z.infer<typeof noteListInput>;
export type NoteTarget = z.infer<typeof noteTarget>;
export type NoteSaveInput = z.infer<typeof noteSaveInput>;
export type NotePinInput = z.infer<typeof notePinInput>;
export type NoteQuickSettings = z.infer<typeof noteQuickSettings>;
export type NoteQuickChange = z.infer<typeof noteQuickChange>;
export type NoteQuickMessage = z.infer<typeof noteQuickMessage>;
export type NoteImageInput = z.infer<typeof noteImageInput>;
export type NoteImage = z.infer<typeof noteImage>;
export type NoteImageType = z.infer<typeof noteImageType>;
