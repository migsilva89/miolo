import { authedRouter } from './rpc.procedures';

export const settings = {
  schema: authedRouter.settings.schema.handler(({ context, input }) => context.settings.queries.schema(input)),
  get: authedRouter.settings.get.handler(async ({ context, input }) => context.settings.queries.get(input)),
  choices: authedRouter.settings.choices.handler(async ({ context, input }) => context.settings.queries.choices(input)),
  set: authedRouter.settings.set.handler(async ({ context, input }) => {
    context.settings.actions.set(input);
    await context.cards.actions.round(input.instanceId, { isFresh: true });
  }),
  signIn: {
    start: authedRouter.settings.signIn.start.handler(async ({ context, input }) => context.signIn.actions.start(input)),
    session: authedRouter.settings.signIn.session.handler(({ context, input }) => context.signIn.queries.session(input)),
    cancel: authedRouter.settings.signIn.cancel.handler(({ context, input }) => {
      context.signIn.actions.cancel(input);
    }),
    options: authedRouter.settings.signIn.options.handler(async ({ context, input }) => context.signIn.queries.options(input)),
    useFound: authedRouter.settings.signIn.useFound.handler(async ({ context, input }) => context.signIn.actions.useFound(input)),
  },
};

export const secrets = {
  set: authedRouter.secrets.set.handler(async ({ context, input }) => {
    await context.settings.actions.secret(input);
    await context.cards.actions.round(input.instanceId, { isFresh: true });
  }),
};
