import { instanceFind, instanceSave } from './instance.utils';
import type * as InstanceTypes from '../../types/instance.types';
import type { InstanceRefreshInput } from '@miolo/contracts';

export function instanceActionRefreshEvery(deps: InstanceTypes.InstanceServiceDeps, { instanceId, minutes }: InstanceRefreshInput): void {
  instanceFind(deps, instanceId);

  instanceSave(deps, {
    ...deps.state.config,
    instances: deps.state.config.instances.map((instance) => {
      if (instance.id !== instanceId) {
        return instance;
      }

      const { refreshMinutes: _old, ...rest } = instance;

      return minutes === null ? rest : { ...rest, refreshMinutes: minutes };
    }),
  });
}
