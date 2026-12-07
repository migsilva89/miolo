import { authedRouter } from './rpc.procedures';

export const routines = {
  list: authedRouter.routines.list.handler(async ({ context, input }) => context.bots.queries.routines(input)),
  create: authedRouter.routines.create.handler(async ({ context, input }) => {
    const routine = await context.bots.actions.routineCreate(input);

    await context.brain.actions.refresh();

    return routine;
  }),
  update: authedRouter.routines.update.handler(async ({ context, input }) => {
    const routine = await context.bots.actions.routineUpdate(input);

    await context.brain.actions.refresh();

    return routine;
  }),
  run: authedRouter.routines.run.handler(async ({ context, input }) => context.bots.actions.routineRun(input)),
  remove: authedRouter.routines.remove.handler(async ({ context, input }) => {
    await context.bots.actions.routineRemove(input);
    await context.brain.actions.refresh();
  }),
};
