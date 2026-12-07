import { bookmarkActionAdd } from './bookmark-action.add';
import { bookmarkActionMove } from './bookmark-action.move';
import { bookmarkActionRemove } from './bookmark-action.remove';
import { bookmarkActionRename } from './bookmark-action.rename';
import { bookmarkQueryTools } from './bookmark-query.tools';
import { bookmarkDir, bookmarkRead } from './bookmark.utils';
import type * as BookmarkTypes from '../../types/bookmark.types';
import type * as ContractsTypes from '@miolo/contracts';

export function makeBookmarkService(deps: BookmarkTypes.BookmarkServiceDeps) {
  return {
    actions: {
      add: (input: ContractsTypes.BookmarkAddInput) => bookmarkActionAdd(deps, input),
      rename: (input: ContractsTypes.BookmarkRenameInput) => bookmarkActionRename(deps, input),
      move: (input: ContractsTypes.BookmarkMoveInput) => bookmarkActionMove(deps, input),
      remove: (input: ContractsTypes.BookmarkTarget) => bookmarkActionRemove(deps, input),
    },
    queries: {
      list: ({ instanceId }: ContractsTypes.InstanceTarget) => bookmarkRead({ dir: bookmarkDir(deps, instanceId) }),
      tools: (params: BookmarkTypes.BookmarkToolsParams) => bookmarkQueryTools(deps, params),
    },
  };
}

export type BookmarkService = ReturnType<typeof makeBookmarkService>;
