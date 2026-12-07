import { authedRouter } from './rpc.procedures';

export const workflows = {
  list: authedRouter.workflows.list.handler(({ context }) => context.workflows.queries.list()),
  get: authedRouter.workflows.get.handler(({ context, input }) => context.workflows.queries.get(input)),
  save: authedRouter.workflows.save.handler(({ context, input }) => context.workflows.actions.save(input)),
  remove: authedRouter.workflows.remove.handler(({ context, input }) => {
    context.workflows.actions.remove(input);
  }),
  run: authedRouter.workflows.run.handler(({ context, input }) => context.workflows.actions.run(input)),
  stop: authedRouter.workflows.stop.handler(({ context, input }) => {
    context.workflows.actions.stop(input);
  }),
  answer: authedRouter.workflows.answer.handler(({ context, input }) => {
    context.workflows.actions.answer(input);
  }),
  runs: authedRouter.workflows.runs.handler(({ context, input }) => context.workflows.queries.runs(input)),
  state: authedRouter.workflows.state.handler(({ context }) => context.workflows.queries.state()),
  testSave: authedRouter.workflows.testSave.handler(({ context, input }) => context.workflows.actions.testSave(input)),
  testRemove: authedRouter.workflows.testRemove.handler(({ context, input }) => context.workflows.actions.testRemove(input)),
  evals: authedRouter.workflows.evals.handler(({ context, input }) => {
    context.workflows.actions.evals(input);
  }),
  events: authedRouter.workflows.events.handler(({ context }) => context.events.queries.sources()),
};
