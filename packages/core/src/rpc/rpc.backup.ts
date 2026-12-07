import { authedRouter } from './rpc.procedures';

export const backup = {
  state: authedRouter.backup.state.handler(({ context }) => context.archive.queries.copies()),
  make: authedRouter.backup.make.handler(async ({ context, input }) => context.archive.actions.copyMake(input)),
  preview: authedRouter.backup.preview.handler(async ({ context, input }) => context.archive.actions.copyPreview(input)),
  restore: authedRouter.backup.restore.handler(async ({ context, input }) => context.archive.actions.copyRestore(input)),
  schedule: authedRouter.backup.schedule.handler(({ context, input }) => context.archive.actions.copySchedule(input)),
  now: authedRouter.backup.now.handler(async ({ context }) => context.archive.actions.copyNow()),
};
