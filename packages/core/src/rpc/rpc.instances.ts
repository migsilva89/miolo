import { Errors } from '@miolo/errors';
import { instanceTrashScreen } from '../services/instance/instance-trash.utils';
import { authedRouter } from './rpc.procedures';
import type { RpcContext } from '../types/rpc.types';

async function instancesListed(context: RpcContext, instanceId: string) {
  await context.cards.actions.refresh();

  const added = context.cards.queries.list().find((instance) => instance.id === instanceId);

  if (!added) {
    throw new Errors.INTERNAL_ERROR({ internal: `Instance "${instanceId}" was saved but is not listed` });
  }

  return added;
}

export const instances = {
  list: authedRouter.instances.list.handler(({ context }) => context.cards.queries.list()),
  add: authedRouter.instances.add.handler(async ({ context, input }) => instancesListed(context, context.instances.actions.add(input))),
  export: authedRouter.instances.export.handler(async ({ context, input }) => context.archive.actions.export(input)),
  import: authedRouter.instances.import.handler(async ({ context, input }) => instancesListed(context, await context.archive.actions.import(input))),
  remove: authedRouter.instances.remove.handler(async ({ context, input }) => {
    context.terminals.actions.closeSpace(input.instanceId);
    await context.bots.actions.close(input);

    try {
      await context.instances.actions.remove({ ...input, by: instanceTrashScreen(context.reqHeaders) });
    } finally {
      // SAFETY: the space leaves the config before its slower trash move, so its workflows are let go even if that fails.
      context.workflows.actions.release();
    }

    void context.cards.actions.refresh();
  }),
  place: authedRouter.instances.place.handler(({ context, input }) => {
    context.instances.actions.place(input);
  }),
  reorder: authedRouter.instances.reorder.handler(({ context, input }) => {
    context.instances.actions.reorder(input);
  }),
  folder: authedRouter.instances.folder.handler(async ({ context, input }) => {
    context.instances.actions.folder(input);
    await context.cards.actions.refresh();
  }),
  refreshEvery: authedRouter.instances.refreshEvery.handler(async ({ context, input }) => {
    context.instances.actions.refreshEvery(input);
    await context.cards.actions.round(input.instanceId);
  }),
  refreshNow: authedRouter.instances.refreshNow.handler(async ({ context, input }) => {
    await context.cards.actions.round(input.instanceId, { isFresh: true });
  }),
  peek: authedRouter.instances.peek.handler(async ({ context, input }) => {
    context.instances.actions.peek(input);
    await context.cards.actions.refresh();
  }),
  resetPlaces: authedRouter.instances.resetPlaces.handler(({ context }) => {
    context.instances.actions.resetPlaces();
  }),
  rename: authedRouter.instances.rename.handler(async ({ context, input }) => {
    context.instances.actions.rename(input);
    await context.cards.actions.refresh();
  }),
  colour: authedRouter.instances.colour.handler(async ({ context, input }) => {
    context.instances.actions.colour(input);
    await context.cards.actions.refresh();
  }),
  tint: authedRouter.instances.tint.handler(async ({ context, input }) => {
    context.instances.actions.tint(input);
    await context.cards.actions.refresh();
  }),
  setEnabled: authedRouter.instances.setEnabled.handler(async ({ context, input }) => {
    if (!input.enabled) {
      await context.bots.actions.close(input);
    }

    context.instances.actions.setEnabled(input);
    await context.cards.actions.refresh();

    if (input.enabled) {
      await context.cards.actions.round(input.instanceId, { isFresh: true });
    }
  }),
};
