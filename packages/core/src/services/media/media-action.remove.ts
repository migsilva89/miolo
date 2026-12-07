import { rmSync } from 'node:fs';
import { mediaFind } from './media.utils';
import type * as MediaTypes from '../../types/media.types';
import type * as ContractsTypes from '@miolo/contracts';

export function mediaActionRemove(deps: MediaTypes.MediaServiceDeps, { instanceId, fileId }: ContractsTypes.MediaTarget): void {
  const { folder, record } = mediaFind(deps, instanceId, fileId);

  rmSync(folder, { recursive: true, force: true });
  rmSync(record, { force: true });
}
