import type * as ContractsTypes from '@miolo/contracts';

export const NOTE_FILE = 'notes.json';

export const NOTE_FOLDER = 'notes';

export const NOTE_EXCERPT_CHARS = 140;

export const NOTE_UNTITLED = 'New note';

export const NOTE_TOOL_SEARCH_LIMIT = 20;

export const NOTE_IMAGE_EXTENSIONS = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp' } as const satisfies Record<ContractsTypes.NoteImageType, string>;

export const NOTE_IMAGE_WORD = 'Image';

export const NOTE_IMAGE_NAME = /^[0-9a-f-]{36}\.(?:png|jpg|gif|webp)$/u;
