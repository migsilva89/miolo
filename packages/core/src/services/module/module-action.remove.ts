import { Errors } from '@miolo/errors';
import { rmSync } from 'node:fs';
import { dirname } from 'node:path';
import { moduleGitSourcesRead, moduleGitSourcesWrite } from './module-git.utils';
import { moduleLifecycleQueued } from './module-lifecycle.utils';
import type * as ModuleTypes from '../../types/module.types';
import type { ModuleTarget } from '@miolo/contracts';

export async function moduleActionRemove(context: ModuleTypes.ModuleContext, { id }: ModuleTarget): Promise<string | null> {
  return moduleLifecycleQueued(context.state, async () => {
    const { modules, broken, off, sources } = context.state.found;
    const source = sources.get(id);

    if (!source?.isCustom) {
      throw new Errors.INTERNAL_ERROR({ internal: source ? `"${id}" comes with Miolo and cannot be removed` : `No module called "${id}"` });
    }

    const isOwn = dirname(source.dir) === context.installDir;

    if (!isOwn && !context.state.roots.includes(source.dir)) {
      throw new Errors.INTERNAL_ERROR({ internal: `"${id}" is one of the modules in ${dirname(source.dir)}; delete its folder ${source.dir} to remove it` });
    }

    await modules.get(id)?.stop?.();
    modules.delete(id);
    broken.delete(id);
    off.delete(id);
    sources.delete(id);

    if (isOwn) {
      const { [id]: _removed, ...rest } = moduleGitSourcesRead(context.installDir);

      rmSync(source.dir, { recursive: true, force: true });
      moduleGitSourcesWrite(context.installDir, rest);
    } else {
      context.state.roots = context.state.roots.filter((root) => root !== source.dir);
    }

    context.onChanged();

    return isOwn ? null : source.dir;
  });
}
