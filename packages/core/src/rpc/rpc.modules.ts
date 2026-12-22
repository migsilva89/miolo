import { Errors } from '@miolo/errors';
import { statSync } from 'node:fs';
import { moduleLifecycleDirs } from '../services/module/module-lifecycle.utils';
import { moduleRoot } from '../services/module/module.utils';
import { authedRouter } from './rpc.procedures';

export const modules = {
  list: authedRouter.modules.list.handler(({ context }) => context.instances.queries.moduleList()),
  icons: authedRouter.modules.icons.handler(({ context }) => context.instances.queries.moduleIcons()),
  views: authedRouter.modules.views.handler(({ context }) => context.instances.queries.moduleViews()),
  status: authedRouter.modules.status.handler(({ context }) => context.modules.queries.status()),
  logs: authedRouter.modules.logs.handler(({ context, input }) => context.modules.queries.logs(input.dir)),
  lookWatch: authedRouter.modules.lookWatch.handler(({ context, signal }) => context.modules.queries.lookWatch({ signal })),
  lookResult: authedRouter.modules.lookResult.handler(({ context, input }) => {
    context.modules.actions.lookResult(input);
  }),
  reload: authedRouter.modules.reload.handler(async ({ context, input }) => ({ error: await context.modules.actions.reload(input.id) })),
  install: authedRouter.modules.install.handler(async ({ context, input }) => {
    const { value, error } = await context.modules.actions.install(input);

    return { id: value, error };
  }),
  updateCheck: authedRouter.modules.updateCheck.handler(async ({ context, input }) => {
    const { value, error } = await context.modules.queries.updateCheck(input);

    return { check: value, error };
  }),
  update: authedRouter.modules.update.handler(async ({ context, input }) => ({ error: (await context.modules.actions.update(input)).error })),
  remove: authedRouter.modules.remove.handler(async ({ context, input }) => {
    const { value: dir, error } = await context.modules.actions.remove(input);

    if (dir) {
      context.instances.actions.removeModuleDir(dir);
    }

    return { error };
  }),
  example: authedRouter.modules.example.handler(({ context, input }) => {
    context.instances.actions.moduleExample(input);
  }),
  addFolder: authedRouter.modules.addFolder.handler(async ({ context, input }) => {
    const dir = moduleRoot(input.dir);

    if (!statSync(dir, { throwIfNoEntry: false })?.isDirectory()) {
      throw new Errors.VALIDATION_ERROR({ fields: { dir: { message: 'This folder does not exist' } } });
    }

    if (moduleLifecycleDirs([dir]).length === 0) {
      throw new Errors.VALIDATION_ERROR({ fields: { dir: { message: 'No module found in this folder: choose a module\'s folder (the one with module.ts) or a folder of modules' } } });
    }

    context.instances.actions.addModuleDir(dir);
    await context.modules.actions.addRoot(dir);
  }),
};
