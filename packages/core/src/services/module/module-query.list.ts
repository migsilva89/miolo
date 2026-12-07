import { moduleLifecycleDirs, moduleLifecycleLoad } from './module-lifecycle.utils';
import type * as ModuleTypes from '../../types/module.types';

export async function moduleQueryList(deps: ModuleTypes.ModuleServiceDeps, state: ModuleTypes.ModuleServiceState): Promise<ModuleTypes.ModuleFound> {
  await Promise.all(moduleLifecycleDirs(state.roots).map(async (dir) => moduleLifecycleLoad(deps, state, dir)));

  return state.found;
}
