import { randomUUID } from 'node:crypto';
import { bookmarkDir, bookmarkRead, bookmarkWrite } from './bookmark.utils';
import type * as BookmarkTypes from '../../types/bookmark.types';
import type * as ContractsTypes from '@miolo/contracts';

export function bookmarkActionAdd(deps: BookmarkTypes.BookmarkServiceDeps, input: ContractsTypes.BookmarkAddInput): ContractsTypes.Bookmark {
  const { instanceId, title, address, addedBy } = input;
  const dir = bookmarkDir(deps, instanceId);
  const list = bookmarkRead({ dir });
  const known = list.find((item) => item.address === address);

  if (known) {
    return known;
  }

  const added = { id: randomUUID(), title, address, addedBy };

  bookmarkWrite(deps, { dir, list: [...list, added] });

  return added;
}
