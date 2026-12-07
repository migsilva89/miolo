import { notePurge, noteReadBody, noteSummaryOf } from './note.utils';
import type * as NoteTypes from '../../types/note.types';
import type * as ContractsTypes from '@miolo/contracts';

export function noteQueryList(deps: NoteTypes.NoteServiceDeps, { query }: ContractsTypes.NoteListInput): ContractsTypes.NoteSummary[] {
  const words = query.toLowerCase().split(/\s+/u).filter(Boolean);

  return notePurge(deps, Date.now())
    .map((entry) => ({ entry, body: noteReadBody(deps, entry.id) }))
    .filter(({ body }) => words.every((word) => body.toLowerCase().includes(word)))
    .map(({ entry, body }) => noteSummaryOf(entry, body))
    .sort((a, b) => b.updatedAt - a.updatedAt);
}
