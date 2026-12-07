import { Errors } from '@miolo/errors';
import { renameSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { moduleGitFetch, moduleGitSourcesRead, moduleGitSourcesWrite } from './module-git.utils';
import { moduleLifecycleLoad, moduleLifecycleQueued } from './module-lifecycle.utils';
import type * as ModuleTypes from '../../types/module.types';
import type { ModuleTarget } from '@miolo/contracts';

export async function moduleActionUpdate(context: ModuleTypes.ModuleContext, { id }: ModuleTarget): Promise<void> {
  await moduleLifecycleQueued(context.state, async () => {
    if (!context.state.isCustomAllowed) {
      throw new Errors.INTERNAL_ERROR({ internal: 'Turn on "Allow modules from outside Miolo" first' });
    }

    const source = moduleGitSourcesRead(context.installDir)[id];

    if (!source) {
      throw new Errors.NOT_FOUND({ resource: 'installed module', resourceId: id });
    }

    const fetched = await moduleGitFetch(context, { url: source.url, ref: source.ref });

    if (fetched.id !== id) {
      rmSync(fetched.staging, { recursive: true, force: true });
      throw new Errors.INTERNAL_ERROR({ internal: `The new version is a different module ("${fetched.id}")` });
    }

    const target = join(context.installDir, id);

    await context.state.found.modules.get(id)?.stop?.();
    rmSync(target, { recursive: true, force: true });
    renameSync(fetched.staging, target);
    moduleGitSourcesWrite(context.installDir, { ...moduleGitSourcesRead(context.installDir), [id]: { ...source, commit: fetched.commit } });
    await moduleLifecycleLoad(context, context.state, target);
    context.onChanged(id);
  });
}
