import { TRASH_KEEP_DAYS } from '@miolo/contracts';
import { Errors } from '@miolo/errors';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { noteStored } from '../../types/note.types';
import { NOTE_EXCERPT_CHARS, NOTE_FILE, NOTE_FOLDER, NOTE_IMAGE_WORD, NOTE_UNTITLED } from './note.constants';
import type * as NoteTypes from '../../types/note.types';
import type * as ContractsTypes from '@miolo/contracts';

const NOTE_KEEP_MS = TRASH_KEEP_DAYS * 24 * 60 * 60 * 1000;

function noteWriteText(file: string, text: string): void {
  mkdirSync(join(file, '..'), { recursive: true });
  writeFileSync(`${file}.tmp`, text);
  renameSync(`${file}.tmp`, file);
}

function noteBodyFile(deps: NoteTypes.NoteServiceDeps, noteId: string): string {
  return join(deps.dataDir, NOTE_FOLDER, `${noteId}.md`);
}

function notePlain(line: string): string {
  return line
    .replace(/!\[([^\]]*)\]\([^)]*\)/gu, (_, alt: string) => alt || NOTE_IMAGE_WORD)
    .replace(/^\s*(?:#{1,6}\s+|[-*+]\s+(?:\[[ xX]\]\s+)?|\d+[.)]\s+|>\s*)/u, '')
    .replace(/\\(?=[\\`*_{}[\]()#+\-.!|>~])/gu, '')
    .replace(/[*_`~]/gu, '')
    .trim();
}

export function noteReadAll(deps: NoteTypes.NoteServiceDeps): NoteTypes.NoteStoredEntry[] {
  const file = join(deps.dataDir, NOTE_FILE);

  try {
    return existsSync(file) ? noteStored.parse(JSON.parse(readFileSync(file, 'utf8'))).notes : [];
  } catch {
    return [];
  }
}

export function noteWriteAll(deps: NoteTypes.NoteServiceDeps, notes: NoteTypes.NoteStoredEntry[]): void {
  noteWriteText(join(deps.dataDir, NOTE_FILE), `${JSON.stringify({ notes }, null, 2)}\n`);
}

export function noteReadBody(deps: NoteTypes.NoteServiceDeps, noteId: string): string {
  const file = noteBodyFile(deps, noteId);

  return existsSync(file) ? readFileSync(file, 'utf8') : '';
}

export function noteWriteBody(deps: NoteTypes.NoteServiceDeps, noteId: string, body: string): void {
  noteWriteText(noteBodyFile(deps, noteId), body);
}

export function noteImageFolder(deps: NoteTypes.NoteServiceDeps, noteId: string): string {
  return join(deps.dataDir, NOTE_FOLDER, noteId);
}

export function noteDropBody(deps: NoteTypes.NoteServiceDeps, noteId: string): void {
  rmSync(noteBodyFile(deps, noteId), { force: true });
  rmSync(noteImageFolder(deps, noteId), { recursive: true, force: true });
}

export function noteFindEntry(deps: NoteTypes.NoteServiceDeps, noteId: string): NoteTypes.NoteStoredEntry {
  const found = noteReadAll(deps).find((entry) => entry.id === noteId);

  if (!found) {
    throw new Errors.NOT_FOUND({ internal: `No note "${noteId}"` });
  }

  return found;
}

export function noteSummaryOf(entry: NoteTypes.NoteStoredEntry, body: string): ContractsTypes.NoteSummary {
  const lines = body.split('\n').map(notePlain).filter(Boolean);

  return {
    ...entry,
    title: lines.at(0)?.slice(0, 200) ?? NOTE_UNTITLED,
    excerpt: lines.slice(1).join(' ').slice(0, NOTE_EXCERPT_CHARS),
  };
}

export function noteFull(deps: NoteTypes.NoteServiceDeps, entry: NoteTypes.NoteStoredEntry): ContractsTypes.Note {
  const body = noteReadBody(deps, entry.id);

  return { ...noteSummaryOf(entry, body), body };
}

export function noteUpdate(deps: NoteTypes.NoteServiceDeps, noteId: string, change: Partial<NoteTypes.NoteStoredEntry>): void {
  noteFindEntry(deps, noteId);
  noteWriteAll(deps, noteReadAll(deps).map((entry) => (entry.id === noteId ? { ...entry, ...change } : entry)));
  deps.onChanged();
}

export function notePurge(deps: NoteTypes.NoteServiceDeps, now: number): NoteTypes.NoteStoredEntry[] {
  const all = noteReadAll(deps);
  const expired = all.filter((entry) => entry.deletedAt !== null && now - entry.deletedAt > NOTE_KEEP_MS);

  if (expired.length === 0) {
    return all;
  }

  for (const entry of expired) {
    noteDropBody(deps, entry.id);
  }

  const kept = all.filter((entry) => !expired.includes(entry));

  noteWriteAll(deps, kept);

  return kept;
}
