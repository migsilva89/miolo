import { TRASH_KEEP_DAYS } from '@miolo/contracts';
import { instanceActionTrashDelete } from './instance-action.trash-delete';
import { instanceTrashIds, instanceTrashRead } from './instance-trash.utils';
import type * as InstanceTypes from '../../types/instance.types';

export async function instanceActionTrashSweep(deps: InstanceTypes.InstanceServiceDeps): Promise<void> {
  const oldest = Date.now() - TRASH_KEEP_DAYS * 24 * 60 * 60 * 1000;
  const expired = instanceTrashIds(deps.dataDir).filter((trashId) => (instanceTrashRead(deps.dataDir, trashId)?.removedAt ?? Infinity) < oldest);

  await Promise.all(expired.map(async (trashId) => instanceActionTrashDelete(deps, { trashId, action: 'expired' })));
}
