import { authedRouter } from './rpc.procedures';

export const trash = {
  list: authedRouter.trash.list.handler(({ context }) => context.instances.queries.trash()),
  restore: authedRouter.trash.restore.handler(async ({ context, input }) => {
    const instanceId = await context.instances.actions.trashRestore(input);

    context.cards.actions.botsChanged(instanceId);
    await context.cards.actions.refresh();
    await context.brain.actions.refresh();
  }),
  delete: authedRouter.trash.delete.handler(async ({ context, input }) => {
    await context.instances.actions.trashDelete(input);
  }),
};
