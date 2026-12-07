import { Errors } from '@miolo/errors';
import { rm } from 'node:fs/promises';
import { instanceTrashDir, instanceTrashLabel, instanceTrashLog, instanceTrashRead } from './instance-trash.utils';
import type * as InstanceTypes from '../../types/instance.types';

export async function instanceActionTrashDelete(
  deps: InstanceTypes.InstanceServiceDeps,
  { trashId, action = 'deleted' }: InstanceTypes.InstanceTrashDeleteParams,
): Promise<void> {
  const entry = instanceTrashRead(deps.dataDir, trashId);

  if (!entry) {
    throw new Errors.NOT_FOUND({ resource: 'trash', resourceId: trashId });
  }

  await deps.secrets.actions.clear({ instanceId: entry.secretInstanceId, keys: entry.secretKeys });
  await rm(instanceTrashDir(deps.dataDir, trashId), { recursive: true, force: true });
  instanceTrashLog(deps.dataDir, {
    action,
    kind: entry.kind,
    id: entry.kind === 'space' ? entry.instance.id : entry.botId,
    label: instanceTrashLabel(deps, entry),
    trashId,
  });
}
