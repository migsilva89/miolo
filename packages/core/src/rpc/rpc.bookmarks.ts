import { authedRouter } from './rpc.procedures';

export const bookmarks = {
  list: authedRouter.bookmarks.list.handler(({ context, input }) => context.bookmarks.queries.list(input)),
  add: authedRouter.bookmarks.add.handler(({ context, input }) => context.bookmarks.actions.add(input)),
  rename: authedRouter.bookmarks.rename.handler(({ context, input }) => {
    context.bookmarks.actions.rename(input);
  }),
  move: authedRouter.bookmarks.move.handler(({ context, input }) => {
    context.bookmarks.actions.move(input);
  }),
  remove: authedRouter.bookmarks.remove.handler(({ context, input }) => {
    context.bookmarks.actions.remove(input);
  }),
};
