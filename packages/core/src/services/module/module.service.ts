import { moduleActionAddRoot } from './module-action.add-root';
import { moduleActionAllow } from './module-action.allow';
import { moduleActionInstall } from './module-action.install';
import { moduleActionReload } from './module-action.reload';
import { moduleActionRemove } from './module-action.remove';
import { moduleActionUpdate } from './module-action.update';
import { moduleLifecycleAttempt } from './module-lifecycle.utils';
import { moduleLookWatch } from './module-look.utils';
import { moduleQueryList } from './module-query.list';
import { moduleQueryStatus } from './module-query.status';
import { moduleQueryTools } from './module-query.tools';
import { moduleQueryUpdateCheck } from './module-query.update-check';
import type * as ModuleTypes from '../../types/module.types';
import type { ModuleInstallInput, ModuleLookResultInput, ModuleTarget } from '@miolo/contracts';

export function makeModuleService(deps: ModuleTypes.ModuleServiceDeps) {
  const state: ModuleTypes.ModuleServiceState = {
    found: {
      modules: new Map(),
      broken: new Map(),
      off: new Set(),
      sources: new Map(),
    },
    roots: [...deps.roots],
    isCustomAllowed: deps.isCustomAllowed,
    queue: Promise.resolve(),
    errors: new Map(),
    looks: new Map(),
    lookListeners: new Map(),
    lookListenerNext: 1,
  };

  const context = { ...deps, state };

  return {
    actions: {
      reload: async (id: string) => moduleActionReload(context, { id }),
      allow: async (on: boolean) => moduleActionAllow(context, { on }),
      addRoot: async (dir: string) => moduleActionAddRoot(context, { dir }),
      install: async (input: ModuleInstallInput) => moduleLifecycleAttempt(async () => moduleActionInstall(context, input)),
      update: async (target: ModuleTarget) => moduleLifecycleAttempt(async () => moduleActionUpdate(context, target)),
      remove: async (target: ModuleTarget) => moduleLifecycleAttempt(async () => moduleActionRemove(context, target)),
      lookResult: ({ id, pictures, notes }: ModuleLookResultInput) => {
        state.looks.get(id)?.resolve({ pictures, notes });
        state.looks.delete(id);
      },
    },
    queries: {
      list: async () => moduleQueryList(deps, state),
      status: () => moduleQueryStatus(context),
      tools: (scope: ModuleTypes.ModuleToolScope) => moduleQueryTools(context, scope),
      updateCheck: async (target: ModuleTarget) => moduleLifecycleAttempt(async () => moduleQueryUpdateCheck(context, target)),
      logs: (dir: string) => [...deps.logs.get(dir) ?? []],
      isCustomAllowed: () => state.isCustomAllowed,
      lookWatch: (params: ModuleTypes.ModuleLookWatchParams) => moduleLookWatch(state, params),
    },
  };
}

export type ModuleService = ReturnType<typeof makeModuleService>;
