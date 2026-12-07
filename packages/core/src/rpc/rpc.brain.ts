import { authedRouter } from './rpc.procedures';

export const brain = {
  graph: authedRouter.brain.graph.handler(({ context }) => context.brain.queries.graph()),
  watch: authedRouter.brain.watch.handler(({ context, signal }) => context.brain.queries.watch({ signal })),
  read: authedRouter.brain.read.handler(({ context, input }) => context.brain.queries.read(input)),
};
