import { authedRouter } from './rpc.procedures';

export const artifacts = {
  list: authedRouter.artifacts.list.handler(({ context, input }) => context.artifacts.queries.list(input)),
  get: authedRouter.artifacts.get.handler(({ context, input }) => context.artifacts.queries.get(input)),
  versions: authedRouter.artifacts.versions.handler(({ context, input }) => context.artifacts.queries.versions(input)),
  rename: authedRouter.artifacts.rename.handler(({ context, input }) => {
    context.artifacts.actions.rename(input);
  }),
  restore: authedRouter.artifacts.restore.handler(({ context, input }) => {
    context.artifacts.actions.restore(input);
  }),
  saveState: authedRouter.artifacts.saveState.handler(({ context, input }) => {
    context.artifacts.actions.saveState(input);
  }),
  newBoard: authedRouter.artifacts.newBoard.handler(({ context, input }) => context.artifacts.actions.newBoard(input)),
  saveBoard: authedRouter.artifacts.saveBoard.handler(({ context, input }) => context.artifacts.actions.saveBoard(input)),
  savePicture: authedRouter.artifacts.savePicture.handler(({ context, input }) => {
    context.artifacts.actions.savePicture(input);
  }),
  saveImage: authedRouter.artifacts.saveImage.handler(({ context, input }) => context.artifacts.actions.saveImage(input)),
  remove: authedRouter.artifacts.remove.handler(({ context, input }) => {
    context.artifacts.actions.remove(input);
  }),
};
