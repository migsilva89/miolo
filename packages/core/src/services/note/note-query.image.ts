import { noteTarget } from '@miolo/contracts';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { NOTE_IMAGE_NAME } from './note.constants';
import { noteImageFolder } from './note.utils';
import type * as NoteTypes from '../../types/note.types';

export function noteQueryImage(deps: NoteTypes.NoteServiceDeps, { noteId, file: name }: NoteTypes.NoteImageFile): string | null {
  if (!noteTarget.safeParse({ noteId }).success || !NOTE_IMAGE_NAME.test(name)) {
    return null;
  }

  const file = join(noteImageFolder(deps, noteId), name);

  return existsSync(file) ? file : null;
}
