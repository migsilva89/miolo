import { Errors } from '@miolo/errors';
import { existsSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { instanceFind, instanceSave } from './instance.utils';
import type * as InstanceTypes from '../../types/instance.types';

export function instanceActionFolder(deps: InstanceTypes.InstanceServiceDeps, { instanceId, folder }: InstanceTypes.InstanceFolderParams): void {
  instanceFind(deps, instanceId);

  const given = folder === null || folder.length === 0 ? null : folder;
  const path = given?.startsWith('~') ? join(homedir(), given.slice(1)) : given;
  const full = path === null ? null : resolve(path);

  if (full !== null && !(existsSync(full) && statSync(full).isDirectory())) {
    throw new Errors.VALIDATION_ERROR({ fields: { folder: { message: 'There is no folder there' } } });
  }

  instanceSave(deps, {
    ...deps.state.config,
    instances: deps.state.config.instances.map((instance) => {
      if (instance.id !== instanceId) {
        return instance;
      }

      const { folder: _old, ...rest } = instance;

      return full === null ? rest : { ...rest, folder: full };
    }),
  });
}
