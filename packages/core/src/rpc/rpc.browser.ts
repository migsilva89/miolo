import { authedRouter } from './rpc.procedures';

export const browser = {
  watch: authedRouter.browser.watch.handler(({ context, signal }) => context.browser.queries.watch({ signal })),
  answer: authedRouter.browser.answer.handler(({ context, input }) => context.browser.actions.answer(input)),
};
