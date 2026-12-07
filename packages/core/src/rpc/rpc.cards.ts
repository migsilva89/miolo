import { authedRouter } from './rpc.procedures';

export const cards = {
  watch: authedRouter.cards.watch.handler(({ context, signal }) => context.cards.queries.watch({ signal })),
  data: authedRouter.cards.data.handler(async ({ context, input }) => context.cards.queries.data(input)),
  run: authedRouter.cards.run.handler(async ({ context, input }) => context.cards.actions.run(input)),
};
