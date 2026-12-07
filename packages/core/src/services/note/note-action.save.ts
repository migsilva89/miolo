import { noteFindEntry, noteFull, noteReadAll, noteWriteAll, noteWriteBody } from './note.utils';
import type * as NoteTypes from '../../types/note.types';
import type * as ContractsTypes from '@miolo/contracts';

export function noteActionSave(deps: NoteTypes.NoteServiceDeps, { id, body, addedBy }: NoteTypes.NoteSaveParams): ContractsTypes.Note {
  const now = Date.now();

  if (id === null) {
    const entry: NoteTypes.NoteStoredEntry = {
      id: crypto.randomUUID(),
      isPinned: false,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      addedBy,
    };

    noteWriteBody(deps, entry.id, body);
    noteWriteAll(deps, [...noteReadAll(deps), entry]);
    deps.onChanged();

    return noteFull(deps, entry);
  }

  const saved = { ...noteFindEntry(deps, id), updatedAt: now };

  noteWriteBody(deps, id, body);
  noteWriteAll(deps, noteReadAll(deps).map((entry) => (entry.id === id ? saved : entry)));

  return noteFull(deps, saved);
}
