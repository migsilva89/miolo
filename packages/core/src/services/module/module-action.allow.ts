import { basename } from 'node:path';
import { moduleLifecycleDirs, moduleLifecycleLoad, moduleLifecycleQueued } from './module-lifecycle.utils';
import type * as ModuleTypes from '../../types/module.types';
import type { SystemStartInput } from '@miolo/contracts';

export async function moduleActionAllow(context: ModuleTypes.ModuleContext, { on: isAllowed }: SystemStartInput): Promise<void> {
  const { state } = context;

  await moduleLifecycleQueued(state, async () => {
    const { modules, broken, off, sources } = state.found;

    state.isCustomAllowed = isAllowed;

    if (isAllowed) {
      await Promise.all(moduleLifecycleDirs(state.roots).filter((dir) => context.isCustom(dir)).map(async (dir) => moduleLifecycleLoad(context, state, dir)));
    } else {
      const custom = [...sources.entries()].filter(([, entry]) => entry.isCustom);

      await Promise.all(custom.map(async ([id]) => modules.get(id)?.stop?.()));

      for (const [id, source] of custom) {
        modules.delete(id);
        broken.delete(id);
        sources.delete(id);
        sources.set(basename(source.dir), source);
        off.add(basename(source.dir));
      }
    }

    context.onChanged();
  });
}
