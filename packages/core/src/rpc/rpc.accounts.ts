import { authedRouter } from './rpc.procedures';

export const accounts = {
  connectors: authedRouter.accounts.connectors.handler(({ context }) => context.accounts.queries.connectors()),
  list: authedRouter.accounts.list.handler(({ context }) => context.accounts.queries.list()),
  start: authedRouter.accounts.start.handler(({ context, input }) => context.accounts.actions.start(input)),
  session: authedRouter.accounts.session.handler(({ context, input }) => context.accounts.queries.session(input)),
  cancel: authedRouter.accounts.cancel.handler(({ context, input }) => {
    context.accounts.actions.cancel(input);
  }),
  password: authedRouter.accounts.password.handler(async ({ context, input }) => context.accounts.actions.password(input)),
  remove: authedRouter.accounts.remove.handler(async ({ context, input }) => {
    await context.accounts.actions.remove(input);
    await context.cards.actions.refresh();
  }),
};
