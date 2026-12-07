import { isAppError } from '@miolo/errors';
import { bookmarkToolAddInput, bookmarkToolListInput } from '../../types/bookmark.types';
import { bookmarkActionAdd } from './bookmark-action.add';
import { bookmarkDir, bookmarkRead } from './bookmark.utils';
import type * as BookmarkTypes from '../../types/bookmark.types';
import type { BotTool } from '@miolo/agents';

export function bookmarkQueryTools(deps: BookmarkTypes.BookmarkServiceDeps, { instanceId, botName }: BookmarkTypes.BookmarkToolsParams): BotTool[] {
  const { $schema: _listDialect, ...listParameters } = bookmarkToolListInput.toJSONSchema({ io: 'input' });
  const { $schema: _addDialect, ...addParameters } = bookmarkToolAddInput.toJSONSchema({ io: 'input' });

  return [
    {
      name: 'browser_bookmarks',
      description: 'List the bookmarks of your space\'s browser (title and address), in the owner\'s order.',
      parameters: listParameters,
      writes: false,
      isOwn: true,
      ask: () => '',
      run: async () => JSON.stringify(bookmarkRead({ dir: bookmarkDir(deps, instanceId) }).map(({ title, address }) => ({ title, address }))),
    },
    {
      name: 'browser_bookmark_add',
      description: 'Add a bookmark to your space\'s browser. Only when the owner wants the page kept.',
      parameters: addParameters,
      writes: true,
      isOwn: false,
      ask: (args) => {
        const { title, address } = bookmarkToolAddInput.parse(args);

        return `Bookmark "${title}" (${address}) in this space's browser?`;
      },
      run: async (args) => {
        try {
          const added = bookmarkActionAdd(deps, {
            instanceId,
            addedBy: botName,
            ...bookmarkToolAddInput.parse(args),
          });

          return `Bookmarked "${added.title}".`;
        } catch (error) {
          if (isAppError(error)) {
            return `Refused: ${error.internal}`;
          }

          throw error;
        }
      },
    },
  ];
}
