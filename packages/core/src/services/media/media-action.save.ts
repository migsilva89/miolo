import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { extname, join } from 'node:path';
import { mediaFind } from './media.utils';
import type * as MediaTypes from '../../types/media.types';
import type * as ContractsTypes from '@miolo/contracts';

export function mediaActionSave(deps: MediaTypes.MediaServiceDeps, { instanceId, fileId }: ContractsTypes.MediaTarget): ContractsTypes.MediaSaved {
  const { file, path } = mediaFind(deps, instanceId, fileId);
  const dir = deps.saveDir();
  const extension = extname(file.name);
  const stem = file.name.slice(0, file.name.length - extension.length);
  let target = join(dir, file.name);

  for (let copy = 1; existsSync(target); copy += 1) {
    target = join(dir, `${stem} (${copy})${extension}`);
  }

  mkdirSync(dir, { recursive: true });
  copyFileSync(path, target);
  deps.showFile(target);

  return { path: target };
}
