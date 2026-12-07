import { noteActionImage } from './note-action.image';
import { noteActionRemove } from './note-action.remove';
import { noteActionSave } from './note-action.save';
import { noteQueryImage } from './note-query.image';
import { noteQueryList } from './note-query.list';
import { noteQueryTools } from './note-query.tools';
import { noteFindEntry, noteFull, noteReadAll, noteReadBody, noteSummaryOf, noteUpdate } from './note.utils';
import type * as NoteTypes from '../../types/note.types';
import type * as ContractsTypes from '@miolo/contracts';

export function makeNoteService(deps: NoteTypes.NoteServiceDeps) {
  return {
    actions: {
      save: (input: ContractsTypes.NoteSaveInput) => noteActionSave(deps, { ...input, addedBy: null }),
      pin: ({ noteId, isPinned }: ContractsTypes.NotePinInput) => noteUpdate(deps, noteId, { isPinned }),
      remove: (input: ContractsTypes.NoteTarget) => noteActionRemove(deps, input),
      restore: ({ noteId }: ContractsTypes.NoteTarget) => noteUpdate(deps, noteId, { deletedAt: null }),
      image: (input: ContractsTypes.NoteImageInput) => noteActionImage(deps, input),
    },
    queries: {
      list: (input: ContractsTypes.NoteListInput) => noteQueryList(deps, input),
      get: ({ noteId }: ContractsTypes.NoteTarget) => noteFull(deps, noteFindEntry(deps, noteId)),
      image: (params: NoteTypes.NoteImageFile) => noteQueryImage(deps, params),
      tools: (params: NoteTypes.NoteToolsParams) => noteQueryTools(deps, params),
      brain: (): NoteTypes.NoteBrainNote[] => noteReadAll(deps).filter((entry) => entry.deletedAt === null).map((entry) => {
        const body = noteReadBody(deps, entry.id);

        return { id: entry.id, title: noteSummaryOf(entry, body).title, body };
      }),
    },
  };
}

export type NoteService = ReturnType<typeof makeNoteService>;
