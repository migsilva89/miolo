import type * as InstanceTypes from '../../types/instance.types';
import type { ModuleToolScope } from '../../types/module.types';
import type { BotTarget } from '@miolo/agents';

export function instanceQueryModuleScope(deps: InstanceTypes.InstanceServiceDeps, target: BotTarget): ModuleToolScope | null {
  if (target.buildsModules === 'off' || (target.buildsModules === 'own' && target.moduleIds.length === 0)) {
    return null;
  }

  const spaces = [target.instanceId, ...target.spaces.map((space) => space.id)];

  return {
    modules: target.buildsModules === 'all' ? null : target.moduleIds,
    spaces,
    sharedWith: (id) => deps.state.running
      .filter(({ module, context }) => module.definition.id === id && !spaces.includes(context.instanceId))
      .map(({ context }) => context.label),
  };
}
