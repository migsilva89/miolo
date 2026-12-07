import { Errors } from '@miolo/errors';
import { existsSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { moduleGitFetch, moduleGitPlainUrl, moduleGitSourcesRead, moduleGitSourcesWrite } from './module-git.utils';
import { moduleLifecycleLoad, moduleLifecycleQueued } from './module-lifecycle.utils';
import type * as ModuleTypes from '../../types/module.types';
import type { ModuleInstallInput } from '@miolo/contracts';

export async function moduleActionInstall(context: ModuleTypes.ModuleContext, { url, ref }: ModuleInstallInput): Promise<string> {
  return moduleLifecycleQueued(context.state, async () => {
    if (!context.state.isCustomAllowed) {
      throw new Errors.INTERNAL_ERROR({ internal: 'Turn on "Allow modules from outside Miolo" first' });
    }

    const plain = moduleGitPlainUrl(url);
    const fetched = await moduleGitFetch(context, { url, ref: ref ?? null });
    const target = join(context.installDir, fetched.id);

    if (existsSync(target) || context.state.found.modules.has(fetched.id)) {
      throw new Errors.INTERNAL_ERROR({ internal: `A module called "${fetched.id}" is already installed` });
    }

    renameSync(fetched.staging, target);
    moduleGitSourcesWrite(context.installDir, {
      ...moduleGitSourcesRead(context.installDir),
      [fetched.id]: { url: plain, ref: ref ?? null, commit: fetched.commit },
    });

    const reason = await moduleLifecycleLoad(context, context.state, target);

    context.onChanged();

    if (reason) {
      throw new Errors.INTERNAL_ERROR({ internal: reason });
    }

    return fetched.id;
  });
}
