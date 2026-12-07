import { authedRouter } from './rpc.procedures';

export const notes = {
  list: authedRouter.notes.list.handler(({ context, input }) => context.notes.queries.list(input)),
  get: authedRouter.notes.get.handler(({ context, input }) => context.notes.queries.get(input)),
  save: authedRouter.notes.save.handler(({ context, input }) => context.notes.actions.save(input)),
  pin: authedRouter.notes.pin.handler(({ context, input }) => {
    context.notes.actions.pin(input);
  }),
  remove: authedRouter.notes.remove.handler(({ context, input }) => {
    context.notes.actions.remove(input);
  }),
  restore: authedRouter.notes.restore.handler(({ context, input }) => {
    context.notes.actions.restore(input);
  }),
  image: authedRouter.notes.image.handler(({ context, input }) => context.notes.actions.image(input)),
};
