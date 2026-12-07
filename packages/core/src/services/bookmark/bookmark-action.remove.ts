import { bookmarkDir, bookmarkRead, bookmarkWrite } from './bookmark.utils';
import type * as BookmarkTypes from '../../types/bookmark.types';
import type * as ContractsTypes from '@miolo/contracts';

export function bookmarkActionRemove(deps: BookmarkTypes.BookmarkServiceDeps, { instanceId, bookmarkId }: ContractsTypes.BookmarkTarget): void {
  const dir = bookmarkDir(deps, instanceId);

  bookmarkWrite(deps, { dir, list: bookmarkRead({ dir }).filter((item) => item.id !== bookmarkId) });
}
