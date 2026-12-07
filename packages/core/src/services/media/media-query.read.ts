import { readFileSync } from 'node:fs';
import { mediaFind } from './media.utils';
import type * as MediaTypes from '../../types/media.types';
import type * as ContractsTypes from '@miolo/contracts';

export function mediaQueryRead(deps: MediaTypes.MediaServiceDeps, { instanceId, fileId }: ContractsTypes.MediaTarget): ContractsTypes.MediaData {
  const { file, path } = mediaFind(deps, instanceId, fileId);

  return { ...file, data: readFileSync(path).toString('base64') };
}
