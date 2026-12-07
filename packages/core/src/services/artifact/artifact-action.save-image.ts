import { Errors } from '@miolo/errors';
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { artifactPictureFile, artifactRecord } from './artifact.utils';
import type * as ArtifactTypes from '../../types/artifact.types';
import type * as ContractsTypes from '@miolo/contracts';

export function artifactActionSaveImage(
  deps: ArtifactTypes.ArtifactServiceDeps,
  { instanceId, artifactId }: ContractsTypes.ArtifactTarget,
): ContractsTypes.ArtifactImageSaved {
  const record = artifactRecord(deps, instanceId, artifactId);
  const picture = artifactPictureFile(deps, instanceId, artifactId, record.version);

  if (!existsSync(picture)) {
    throw new Errors.NOT_FOUND({ resource: 'artifact picture', resourceId: artifactId });
  }

  const dir = deps.saveDir();
  const stem = Array.from(record.title).filter((character) => character.charCodeAt(0) >= 32 && !'<>:"/\\|?*'.includes(character)).join('').trim() || 'Artifact';
  let target = join(dir, `${stem}.png`);

  for (let copy = 1; existsSync(target); copy += 1) {
    target = join(dir, `${stem} (${copy}).png`);
  }

  mkdirSync(dir, { recursive: true });
  copyFileSync(picture, target);
  deps.showFile(target);

  return { path: target };
}
