import { BOT_NO_SPACE } from '@miolo/contracts';
import { instanceActionUpdate } from './instance-action.update';
import { instanceTrashData, instanceTrashLog, instanceTrashMove, instanceTrashNewId, instanceTrashSecretsMove, instanceTrashWrite } from './instance-trash.utils';
import { instanceBotDir, instanceBotFind, instanceBotSecretKeys, instanceNoSpaceSave } from './instance.utils';
import type * as InstanceTypes from '../../types/instance.types';

export async function instanceActionBotRemove(
  deps: InstanceTypes.InstanceServiceDeps,
  { close, by, ...params }: InstanceTypes.InstanceBotRemoveParams,
): Promise<void> {
  const { running, bot } = instanceBotFind(deps, params);
  const trashId = instanceTrashNewId('bot');
  const secretKeys = instanceBotSecretKeys(params.botId, bot.values);
  const place = params.instanceId === BOT_NO_SPACE ? deps.state.config.bots[params.botId]?.place : undefined;

  instanceTrashWrite(deps.dataDir, trashId, {
    kind: 'bot',
    removedAt: Date.now(),
    by,
    secretInstanceId: trashId,
    secretKeys,
    instanceId: params.instanceId,
    spaceLabel: running.context.label,
    botId: params.botId,
    bot: place ? { ...bot.values, place } : bot.values,
  });
  await instanceTrashSecretsMove(deps, { instanceId: params.instanceId, keys: secretKeys }, { instanceId: trashId, keys: secretKeys });

  if (params.instanceId === BOT_NO_SPACE) {
    instanceNoSpaceSave(deps, ({ [params.botId]: _removed, ...bots }) => bots);
  } else {
    instanceActionUpdate(deps, {
      instanceId: params.instanceId,
      change: ({ bots: { [params.botId]: _removed, ...bots }, ...instance }) => ({ ...instance, bots }),
    });
  }

  await close();
  await instanceTrashMove(deps.dataDir, instanceBotDir(running.context.dataDir, params.botId), instanceTrashData(deps.dataDir, trashId));
  instanceTrashLog(deps.dataDir, {
    action: 'removed',
    kind: 'bot',
    id: params.botId,
    label: bot.values.name,
    trashId,
    by,
  });
}
