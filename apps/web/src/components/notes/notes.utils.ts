import { NOTE_IMAGE_MAX_BYTES } from '@miolo/contracts';
import { NOTES_BASE64_CHUNK, NOTES_DAY_MS, NOTES_IMAGE_QUALITY, NOTES_IMAGE_SIDE_MAX } from './notes.constants';
import type * as NotesTypes from '../../types/notes.types';
import type * as ContractsTypes from '@miolo/contracts';

function notesDayStart(at: number): number {
  const day = new Date(at);

  day.setHours(0, 0, 0, 0);

  return day.getTime();
}

function notesPeriod(at: number, now: number): string {
  const today = notesDayStart(now);

  if (at >= today) {
    return 'Today';
  }

  if (at >= today - 7 * NOTES_DAY_MS) {
    return 'Previous 7 Days';
  }

  if (at >= today - 30 * NOTES_DAY_MS) {
    return 'Previous 30 Days';
  }

  const when = new Date(at);
  const isThisYear = when.getFullYear() === new Date(now).getFullYear();

  return when.toLocaleDateString('en-GB', isThisYear ? { month: 'long' } : { month: 'long', year: 'numeric' });
}

export function notesSections(notes: ContractsTypes.NoteSummary[], now: number): NotesTypes.NotesSection[] {
  const sections: NotesTypes.NotesSection[] = [];

  const notesAdd = (label: string, note: ContractsTypes.NoteSummary) => {
    const found = sections.find((section) => section.label === label);

    if (found) {
      found.notes.push(note);
    } else {
      sections.push({ label, notes: [note] });
    }
  };

  const live = notes.filter((note) => note.deletedAt === null);

  for (const note of live.filter((each) => each.isPinned)) {
    notesAdd('Pinned', note);
  }

  for (const note of live.filter((each) => !each.isPinned)) {
    notesAdd(notesPeriod(note.updatedAt, now), note);
  }

  for (const note of notes.filter((each) => each.deletedAt !== null)) {
    notesAdd('Recently Deleted', note);
  }

  return sections;
}

export function notesRowTime(at: number, now: number): string {
  if (at >= notesDayStart(now)) {
    return new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  }

  if (at >= notesDayStart(now) - 6 * NOTES_DAY_MS) {
    return new Date(at).toLocaleDateString('en-GB', { weekday: 'long' });
  }

  return new Date(at).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
  });
}

export function notesStamp(at: number): string {
  const when = new Date(at);

  const day = when.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return `${day} at ${when.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
}

export function notesQuickSend(message: ContractsTypes.NoteQuickMessage) {
  void window.mioloWindow?.tell(message).catch(() => undefined);
}

export async function notesBase64(file: Blob): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const parts: string[] = [];

  for (let start = 0; start < bytes.length; start += NOTES_BASE64_CHUNK) {
    parts.push(String.fromCharCode(...bytes.subarray(start, start + NOTES_BASE64_CHUNK)));
  }

  return btoa(parts.join(''));
}

export function notesImageMissed(results: PromiseSettledResult<ContractsTypes.NoteImage>[]): string {
  const failed = results.flatMap((result) => (result.status === 'rejected' ? [result.reason] : []));

  if (failed.length === 0) {
    return '';
  }

  const isTooBig = failed.every((reason) => reason instanceof RangeError);
  const subject = failed.length === 1 ? 'An image was' : `${failed.length} images were`;

  return isTooBig ? `${subject} not added: over 10 MB even when made smaller` : `${subject} not added. Try again`;
}

function notesCanvasBlob(canvas: HTMLCanvasElement, type: ContractsTypes.NoteImageType): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob(resolve, type, NOTES_IMAGE_QUALITY);
  });
}

export async function notesImageShrink(file: File, type: ContractsTypes.NoteImageType): Promise<NotesTypes.NotesImageFitted> {
  const bitmap = type === 'image/gif' ? null : await createImageBitmap(file).catch(() => null);

  if (!bitmap) {
    return { blob: file, type };
  }

  const scale = Math.min(1, NOTES_IMAGE_SIDE_MAX / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');

  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const same = scale < 1 ? await notesCanvasBlob(canvas, type) ?? file : file;

  if (same.size <= NOTE_IMAGE_MAX_BYTES || type === 'image/jpeg') {
    return { blob: same, type };
  }

  const jpeg = await notesCanvasBlob(canvas, 'image/jpeg');

  return jpeg ? { blob: jpeg, type: 'image/jpeg' } : { blob: same, type };
}
