import { z } from 'zod';
import type * as ContractsTypes from '@miolo/contracts';

export interface NoteSaveParams extends ContractsTypes.NoteSaveInput {
  addedBy: string | null;
}

export interface NoteServiceDeps {
  dataDir: string;
  onChanged: () => void;
}

const noteStoredEntry = z.object({
  id: z.uuid(),
  isPinned: z.boolean().catch(false),
  createdAt: z.number(),
  updatedAt: z.number(),
  deletedAt: z.number().nullable().catch(null),
  addedBy: z.string().max(200).nullable().catch(null),
});

export const noteStored = z.object({
  notes: z.array(z.unknown()).catch([]).transform((list) => list.flatMap((entry) => {
    const parsed = noteStoredEntry.safeParse(entry);

    return parsed.success ? [parsed.data] : [];
  })),
}).catch({ notes: [] });

export type NoteStoredEntry = z.infer<typeof noteStoredEntry>;

export type NoteToolRun<Input> = (args: Input) => string;

export interface NoteToolsParams {
  botName: string;
  mayAdd: boolean;
}

export interface NoteBrainNote {
  id: string;
  title: string;
  body: string;
}

export const noteToolSearchInput = z.object({
  query: z.string().trim().max(200).describe('Words the note must contain; empty lists the latest notes'),
}).strict();

export const noteToolReadInput = z.object({ noteId: z.uuid().describe('The note id from notes_search') }).strict();

export const noteToolAddInput = z.object({
  text: z.string().trim().min(1).max(20_000).describe('The note in markdown; its first line is the title'),
}).strict();

export interface NoteImageFile {
  noteId: string;
  file: string;
}
