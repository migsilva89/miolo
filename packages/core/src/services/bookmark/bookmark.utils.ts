import { Errors } from '@miolo/errors';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { bookmarkStored } from '../../types/bookmark.types';
import { BOOKMARK_FILE } from './bookmark.constants';
import type * as BookmarkTypes from '../../types/bookmark.types';
import type { Bookmark } from '@miolo/contracts';

function bookmarkFile(dir: string): string {
  return join(dir, BOOKMARK_FILE);
}

export function bookmarkRead({ dir }: { dir: string }): Bookmark[] {
  const file = bookmarkFile(dir);

  if (!existsSync(file)) {
    return [];
  }

  try {
    return bookmarkStored.parse(JSON.parse(readFileSync(file, 'utf8')));
  } catch {
    return [];
  }
}

export function bookmarkDir(deps: BookmarkTypes.BookmarkServiceDeps, instanceId: string): string {
  const dir = deps.dirOf(instanceId);

  if (!dir) {
    throw new Errors.NOT_FOUND({ internal: `No space "${instanceId}"` });
  }

  return dir;
}

export function bookmarkWrite(deps: BookmarkTypes.BookmarkServiceDeps, { dir, list }: { dir: string; list: Bookmark[] }): void {
  const file = bookmarkFile(dir);

  mkdirSync(dir, { recursive: true });
  writeFileSync(`${file}.tmp`, `${JSON.stringify(list, null, 2)}\n`);
  renameSync(`${file}.tmp`, file);
  deps.onChanged();
}
