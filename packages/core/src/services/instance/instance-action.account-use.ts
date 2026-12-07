import { instanceAccountList, instanceAccountValues } from '../../types/instance.types';
import { moduleSettingsSchema } from '../module/module.utils';
import { instanceActionUpdate } from './instance-action.update';
import { instanceRunningOf } from './instance.utils';
import type * as InstanceTypes from '../../types/instance.types';

export function instanceActionAccountUse(
  deps: InstanceTypes.InstanceServiceDeps,
  { instanceId, id, connector }: InstanceTypes.InstanceAccountUseParams,
): string | null {
  const running = instanceRunningOf(deps, instanceId);
  const { properties = {} } = moduleSettingsSchema(running?.module.settings);
  const key = Object.entries(properties).find(([, field]) => field.accounts?.connector === connector)?.[0];

  if (!running || !key) {
    return null;
  }

  instanceActionUpdate(deps, {
    instanceId,
    change: (instance) => {
      const values = instanceAccountValues.parse(instance.settings);

      return { ...instance, settings: { ...values, [key]: [...new Set([...instanceAccountList.parse(values[key]), id])] } };
    },
  });

  return key;
}
