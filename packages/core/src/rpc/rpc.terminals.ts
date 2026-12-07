import { authedRouter } from './rpc.procedures';

export const terminals = {
  list: authedRouter.terminals.list.handler(({ context, input }) => context.terminals.queries.list(input)),
  open: authedRouter.terminals.open.handler(({ context, input }) => context.terminals.actions.open(input)),
  watch: authedRouter.terminals.watch.handler(({ context, input, signal }) => context.terminals.queries.watch({ ...input, signal })),
  write: authedRouter.terminals.write.handler(({ context, input }) => {
    context.terminals.actions.write(input);
  }),
  resize: authedRouter.terminals.resize.handler(({ context, input }) => {
    context.terminals.actions.resize(input);
  }),
  close: authedRouter.terminals.close.handler(({ context, input }) => {
    context.terminals.actions.close(input);
  }),
};
