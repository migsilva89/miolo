import { bookmarkDir, bookmarkRead, bookmarkWrite } from './bookmark.utils';
import type * as BookmarkTypes from '../../types/bookmark.types';
import type * as ContractsTypes from '@miolo/contracts';

export function bookmarkActionMove(deps: BookmarkTypes.BookmarkServiceDeps, { instanceId, bookmarkId, to }: ContractsTypes.BookmarkMoveInput): void {
  const dir = bookmarkDir(deps, instanceId);
  const list = bookmarkRead({ dir });
  const moving = list.find((item) => item.id === bookmarkId);

  if (!moving) {
    return;
  }

  const rest = list.filter((item) => item !== moving);

  bookmarkWrite(deps, { dir, list: [...rest.slice(0, to), moving, ...rest.slice(to)] });
}
