import { BOT_NO_SPACE } from '@miolo/contracts';
import { Errors } from '@miolo/errors';
import { mkdirSync, renameSync, rmSync } from 'node:fs';
import { dirname } from 'node:path';
import { instanceActionAdopt } from './instance-action.adopt';
import { instanceActionUpdate } from './instance-action.update';
import { instanceTrashData, instanceTrashDir, instanceTrashLabel, instanceTrashLog, instanceTrashPendingDrop, instanceTrashPendingFrom, instanceTrashRead, instanceTrashSecretsMove } from './instance-trash.utils';
import { instanceAddProblem, instanceBotDir, instanceFind, instanceFreeBotId, instanceFreeId, instanceNoSpaceSave, instanceOwnerDir } from './instance.utils';
import type * as InstanceTypes from '../../types/instance.types';
import type * as ContractsTypes from '@miolo/contracts';

export async function instanceActionTrashRestore(deps: InstanceTypes.InstanceServiceDeps, { trashId }: ContractsTypes.TrashTarget): Promise<string> {
  const entry = instanceTrashRead(deps.dataDir, trashId);

  if (!entry) {
    throw new Errors.NOT_FOUND({ resource: 'trash', resourceId: trashId });
  }

  const data = instanceTrashPendingFrom(deps.dataDir, instanceTrashData(deps.dataDir, trashId)) ?? instanceTrashData(deps.dataDir, trashId);
  const trashed = { instanceId: entry.secretInstanceId, keys: entry.secretKeys };

  const instanceRestoreSpace = async (space: InstanceTypes.InstanceTrashSpace): Promise<string> => {
    const problem = instanceAddProblem(deps, space.instance.module);

    if (problem) {
      throw new Errors.CONFLICT({ internal: problem });
    }

    await instanceTrashSecretsMove(deps, trashed, { instanceId: instanceFreeId(deps, space.instance.id), keys: space.secretKeys });

    return instanceActionAdopt(deps, { space: space.instance, dir: data });
  };

  const instanceRestoreBot = async (removed: InstanceTypes.InstanceTrashBot): Promise<string> => {
    const hasSpace = removed.instanceId !== BOT_NO_SPACE && deps.state.config.instances.some((instance) => instance.id === removed.instanceId);
    const instanceId = hasSpace ? removed.instanceId : BOT_NO_SPACE;
    const ownerDir = instanceOwnerDir(deps.dataDir, instanceId);
    const botId = instanceFreeBotId(hasSpace ? instanceFind(deps, instanceId) : deps.state.config, ownerDir, removed.botId);
    const target = instanceBotDir(ownerDir, botId);
    const keys = removed.secretKeys.map((key) => key.replace(`bot.${removed.botId}.`, `bot.${botId}.`));
    const { place, ...bot } = removed.bot;

    await instanceTrashSecretsMove(deps, trashed, { instanceId, keys });
    mkdirSync(dirname(target), { recursive: true });
    renameSync(data, target);

    if (hasSpace) {
      instanceActionUpdate(deps, { instanceId, change: (instance) => ({ ...instance, bots: { ...instance.bots, [botId]: bot } }) });
    } else {
      instanceNoSpaceSave(deps, (bots) => ({ ...bots, [botId]: place ? { ...bot, place } : bot }));
    }

    return instanceId;
  };

  const instanceId = entry.kind === 'space' ? await instanceRestoreSpace(entry) : await instanceRestoreBot(entry);

  instanceTrashPendingDrop(deps.dataDir, instanceTrashData(deps.dataDir, trashId));
  rmSync(instanceTrashDir(deps.dataDir, trashId), { recursive: true, force: true });
  instanceTrashLog(deps.dataDir, {
    action: 'restored',
    kind: entry.kind,
    id: entry.kind === 'space' ? entry.instance.id : entry.botId,
    label: instanceTrashLabel(deps, entry),
    trashId,
  });

  return instanceId;
}
