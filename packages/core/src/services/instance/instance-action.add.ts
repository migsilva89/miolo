import { Errors } from '@miolo/errors';
import { instanceActionStart } from './instance-action.start';
import { instanceAddProblem, instanceFreeId, instanceSave } from './instance.utils';
import type * as InstanceTypes from '../../types/instance.types';

export function instanceActionAdd(deps: InstanceTypes.InstanceServiceDeps, { module: moduleId, label }: InstanceTypes.InstanceAddParams): string {
  if (!deps.modules.has(moduleId)) {
    throw new Errors.NOT_FOUND({ resource: 'module', resourceId: moduleId });
  }

  const problem = instanceAddProblem(deps, moduleId);

  if (problem) {
    throw new Errors.CONFLICT({ internal: problem });
  }

  const instanceId = instanceFreeId(deps, moduleId);

  instanceSave(deps, {
    ...deps.state.config,
    instances: [...deps.state.config.instances, {
      id: instanceId,
      module: moduleId,
      label,
      enabled: true,
      settings: {},
      bots: {},
      unreadBots: {},
      secrets: [],
    }],
  });
  instanceActionStart(deps);

  return instanceId;
}
