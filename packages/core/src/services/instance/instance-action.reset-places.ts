import { instanceSave } from './instance.utils';
import type * as InstanceTypes from '../../types/instance.types';

export function instanceActionResetPlaces(deps: InstanceTypes.InstanceServiceDeps): void {
  instanceSave(deps, {
    ...deps.state.config,
    instances: deps.state.config.instances.map(({ place: _place, ...instance }) => instance),
  });
}
