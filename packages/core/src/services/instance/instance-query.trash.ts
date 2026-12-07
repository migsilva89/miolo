import { BOT_NO_SPACE, TRASH_KEEP_DAYS } from '@miolo/contracts';
import { instanceTrashIds, instanceTrashLabel, instanceTrashRead } from './instance-trash.utils';
import { instanceRunningOf } from './instance.utils';
import type * as InstanceTypes from '../../types/instance.types';
import type * as ContractsTypes from '@miolo/contracts';

export function instanceQueryTrash(deps: InstanceTypes.InstanceServiceDeps): ContractsTypes.TrashItem[] {
  const instanceRemovedBy = (by: ContractsTypes.TrashBy) => (by.by === 'window' ? by.screen : `${instanceRunningOf(deps, by.instanceId)?.bots[by.botId]?.name ?? by.botId}, a bot`);

  return instanceTrashIds(deps.dataDir).flatMap((trashId) => {
    const entry = instanceTrashRead(deps.dataDir, trashId);

    return entry ? [{
      trashId,
      kind: entry.kind,
      label: instanceTrashLabel(deps, entry),
      spaceLabel: entry.kind === 'bot' && entry.instanceId !== BOT_NO_SPACE ? entry.spaceLabel : null,
      removedAt: entry.removedAt,
      expiresAt: entry.removedAt + TRASH_KEEP_DAYS * 24 * 60 * 60 * 1000,
      by: instanceRemovedBy(entry.by),
    }] : [];
  }).sort((a, b) => b.removedAt - a.removedAt);
}
