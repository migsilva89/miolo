import { NOTE_FILES_PATH, NOTE_IMAGE_MAX_BYTES } from '@miolo/contracts';
import { Errors } from '@miolo/errors';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { NOTE_IMAGE_EXTENSIONS } from './note.constants';
import { noteFindEntry, noteImageFolder } from './note.utils';
import type * as NoteTypes from '../../types/note.types';
import type * as ContractsTypes from '@miolo/contracts';

export function noteActionImage(deps: NoteTypes.NoteServiceDeps, { noteId, type, data }: ContractsTypes.NoteImageInput): ContractsTypes.NoteImage {
  noteFindEntry(deps, noteId);

  const bytes = Buffer.from(data, 'base64');

  if (bytes.length === 0 || bytes.length > NOTE_IMAGE_MAX_BYTES) {
    throw new Errors.VALIDATION_ERROR({ fields: { data: { message: 'An image up to 10 MB' } } });
  }

  const name = `${crypto.randomUUID()}.${NOTE_IMAGE_EXTENSIONS[type]}`;
  const folder = noteImageFolder(deps, noteId);

  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, name), bytes);

  return { path: `${NOTE_FILES_PATH}/${noteId}/${name}` };
}
