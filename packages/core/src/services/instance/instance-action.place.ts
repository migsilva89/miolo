import { instanceFind, instanceSave } from './instance.utils';
import type * as InstanceTypes from '../../types/instance.types';

export function instanceActionPlace(deps: InstanceTypes.InstanceServiceDeps, { instanceId, place }: InstanceTypes.InstancePlaceParams): void {
  instanceFind(deps, instanceId);
  instanceSave(deps, {
    ...deps.state.config,
    instances: deps.state.config.instances.map((instance) => (instance.id === instanceId ? { ...instance, place } : instance)),
  });
}
