import { authedRouter } from './rpc.procedures';

export const welcome = {
  state: authedRouter.welcome.state.handler(({ context }) => context.instances.queries.welcome()),
  start: authedRouter.welcome.start.handler(({ context }) => {
    context.instances.actions.welcomeStart();
  }),
  finish: authedRouter.welcome.finish.handler(({ context }) => {
    context.instances.actions.welcomeFinish();
  }),
};
