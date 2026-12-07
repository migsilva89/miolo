import { join } from 'node:path';
import { instanceActionStart } from './instance-action.start';
import { instanceTrashData, instanceTrashLog, instanceTrashMove, instanceTrashNewId, instanceTrashSecretsMove, instanceTrashWrite } from './instance-trash.utils';
import { instanceFind, instanceSave, instanceSpaceSecretKeys } from './instance.utils';
import type * as InstanceTypes from '../../types/instance.types';

export async function instanceActionRemove(deps: InstanceTypes.InstanceServiceDeps, { instanceId, by }: InstanceTypes.InstanceRemoveParams): Promise<void> {
  const instance = instanceFind(deps, instanceId);
  const module = deps.modules.get(instance.module);
  const label = instance.label ?? module?.definition.name ?? instance.module;
  const trashId = instanceTrashNewId('space');

  const secretKeys = instanceSpaceSecretKeys(deps, instance);

  instanceTrashWrite(deps.dataDir, trashId, {
    kind: 'space',
    removedAt: Date.now(),
    by,
    secretInstanceId: trashId,
    secretKeys,
    instance,
  });
  await instanceTrashSecretsMove(deps, { instanceId, keys: secretKeys }, { instanceId: trashId, keys: secretKeys });
  instanceSave(deps, { ...deps.state.config, instances: deps.state.config.instances.filter((candidate) => candidate.id !== instanceId) });
  instanceActionStart(deps);
  await instanceTrashMove(deps.dataDir, join(deps.dataDir, 'instances', instanceId), instanceTrashData(deps.dataDir, trashId));
  instanceTrashLog(deps.dataDir, {
    action: 'removed',
    kind: 'space',
    id: instanceId,
    label,
    trashId,
    by,
  });
}
