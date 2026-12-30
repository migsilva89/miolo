import { instanceSave } from './instance.utils';
import type * as InstanceTypes from '../../types/instance.types';
import type { InstanceReorderInput } from '@miolo/contracts';

export function instanceActionReorder(deps: InstanceTypes.InstanceServiceDeps, { instanceIds }: InstanceReorderInput): void {
  const { config } = deps.state;
  const moved = [...new Set(instanceIds)].flatMap((id) => config.instances.filter((instance) => instance.id === id));
  const named = new Set(moved);

  instanceSave(deps, { ...config, instances: config.instances.map((instance) => (named.has(instance) ? moved.shift() ?? instance : instance)) });
}
