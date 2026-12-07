import { BOT_NO_SPACE } from '@miolo/contracts';
import { instanceActionUpdate } from './instance-action.update';
import { instanceFind, instanceFreeBotId, instanceNoSpaceSave, instanceOwnerDir } from './instance.utils';
import type * as InstanceTypes from '../../types/instance.types';

export function instanceActionBotCreate(deps: InstanceTypes.InstanceServiceDeps, { instanceId, values }: InstanceTypes.InstanceBotCreateParams): string {
  const isNoSpace = instanceId === BOT_NO_SPACE;
  const owner = isNoSpace ? deps.state.config : instanceFind(deps, instanceId);
  const base = values.name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/gu, '-').replace(/^-+|-+$/gu, '') || 'bot';
  const botId = instanceFreeBotId(owner, instanceOwnerDir(deps.dataDir, instanceId), base);

  if (isNoSpace) {
    instanceNoSpaceSave(deps, (bots) => ({ ...bots, [botId]: values }));
  } else {
    instanceActionUpdate(deps, {
      instanceId,
      change: (instance) => ({ ...instance, bots: { ...instance.bots, [botId]: values } }),
    });
  }

  return botId;
}
