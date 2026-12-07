import { instanceFind, instanceSave } from './instance.utils';
import type * as InstanceTypes from '../../types/instance.types';

export function instanceActionPeek(deps: InstanceTypes.InstanceServiceDeps, { instanceId, peek, isPeekOn }: InstanceTypes.InstancePeekParams): void {
  instanceFind(deps, instanceId);
  instanceSave(deps, {
    ...deps.state.config,
    instances: deps.state.config.instances.map((instance) => {
      if (instance.id !== instanceId) {
        return instance;
      }

      const { peek: _old, ...rest } = instance;
      const kept = peek === undefined ? instance.peek : peek ?? undefined;
      const changed = { ...rest, isPeekOn: isPeekOn ?? instance.isPeekOn };

      return kept ? { ...changed, peek: kept } : changed;
    }),
  });
}
