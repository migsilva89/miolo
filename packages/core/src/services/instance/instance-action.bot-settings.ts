import { BOT_NO_SPACE } from '@miolo/contracts';
import { instanceActionUpdate } from './instance-action.update';
import { instanceBotFind, instanceNoSpaceSave } from './instance.utils';
import type * as InstanceTypes from '../../types/instance.types';

export function instanceActionBotSettings(deps: InstanceTypes.InstanceServiceDeps, { values, ...params }: InstanceTypes.InstanceBotSetParams): void {
  instanceBotFind(deps, params);

  if (params.instanceId === BOT_NO_SPACE) {
    instanceNoSpaceSave(deps, (bots) => ({ ...bots, [params.botId]: { ...values, place: bots[params.botId]?.place } }));
    return;
  }

  instanceActionUpdate(deps, {
    instanceId: params.instanceId,
    change: (instance) => ({ ...instance, bots: { ...instance.bots, [params.botId]: values } }),
  });
}
