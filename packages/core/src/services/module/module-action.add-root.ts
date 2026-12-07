import { moduleLifecycleDirs, moduleLifecycleIdOf, moduleLifecycleLoad, moduleLifecycleQueued } from './module-lifecycle.utils';
import type * as ModuleTypes from '../../types/module.types';
import type { ModuleFolderInput } from '@miolo/contracts';

export async function moduleActionAddRoot(context: ModuleTypes.ModuleContext, { dir: root }: ModuleFolderInput): Promise<void> {
  const { state } = context;

  await moduleLifecycleQueued(state, async () => {
    if (!state.roots.includes(root)) {
      state.roots.push(root);
    }

    const fresh = moduleLifecycleDirs([root]).filter((dir) => moduleLifecycleIdOf(state, dir) === undefined);

    await Promise.all(fresh.map(async (dir) => moduleLifecycleLoad(context, state, dir)));
    context.onChanged();
  });
}
