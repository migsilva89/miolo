import { instanceActionStart } from './instance-action.start';
import { instanceFind, instanceSave } from './instance.utils';
import type * as InstanceTypes from '../../types/instance.types';

export function instanceActionUpdate(deps: InstanceTypes.InstanceServiceDeps, { instanceId, change }: InstanceTypes.InstanceUpdateParams): void {
  const updated = change(instanceFind(deps, instanceId));

  instanceSave(deps, {
    ...deps.state.config,
    instances: deps.state.config.instances.map((instance) => (instance.id === instanceId ? updated : instance)),
  });
  instanceActionStart(deps);
}
