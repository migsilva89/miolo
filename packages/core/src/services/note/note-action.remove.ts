import { noteDropBody, noteFindEntry, noteReadAll, noteReadBody, noteUpdate, noteWriteAll } from './note.utils';
import type * as NoteTypes from '../../types/note.types';
import type * as ContractsTypes from '@miolo/contracts';

export function noteActionRemove(deps: NoteTypes.NoteServiceDeps, { noteId }: ContractsTypes.NoteTarget): void {
  if (noteFindEntry(deps, noteId).deletedAt === null && noteReadBody(deps, noteId).trim() !== '') {
    noteUpdate(deps, noteId, { deletedAt: Date.now(), isPinned: false });

    return;
  }

  noteDropBody(deps, noteId);
  noteWriteAll(deps, noteReadAll(deps).filter((entry) => entry.id !== noteId));
  deps.onChanged();
}
