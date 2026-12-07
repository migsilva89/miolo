import { bookmarkDir, bookmarkRead, bookmarkWrite } from './bookmark.utils';
import type * as BookmarkTypes from '../../types/bookmark.types';
import type * as ContractsTypes from '@miolo/contracts';

export function bookmarkActionRename(deps: BookmarkTypes.BookmarkServiceDeps, { instanceId, bookmarkId, title }: ContractsTypes.BookmarkRenameInput): void {
  const dir = bookmarkDir(deps, instanceId);

  bookmarkWrite(deps, { dir, list: bookmarkRead({ dir }).map((item) => (item.id === bookmarkId ? { ...item, title } : item)) });
}
