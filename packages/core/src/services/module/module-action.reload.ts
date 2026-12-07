import { Errors } from '@miolo/errors';
import { moduleLifecycleLoad, moduleLifecycleQueued } from './module-lifecycle.utils';
import type * as ModuleTypes from '../../types/module.types';
import type { ModuleTarget } from '@miolo/contracts';

export async function moduleActionReload(context: ModuleTypes.ModuleContext, { id }: ModuleTarget): Promise<string | null> {
  const { state } = context;

  return moduleLifecycleQueued(state, async () => {
    const source = state.found.sources.get(id);

    if (!source) {
      throw new Errors.NOT_FOUND({ resource: 'module', resourceId: id });
    }

    const reason = await moduleLifecycleLoad(context, state, source.dir);

    context.onChanged(id);

    return reason;
  });
}
