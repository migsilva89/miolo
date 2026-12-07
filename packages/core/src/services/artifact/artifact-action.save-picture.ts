import { existsSync } from 'node:fs';
import { artifactPictureFile, artifactRecord, artifactWritePicture } from './artifact.utils';
import type * as ArtifactTypes from '../../types/artifact.types';
import type * as ContractsTypes from '@miolo/contracts';

export function artifactActionSavePicture(
  deps: ArtifactTypes.ArtifactServiceDeps,
  { instanceId, artifactId, version, picture }: ContractsTypes.ArtifactSavePictureInput,
) {
  const record = artifactRecord(deps, instanceId, artifactId);

  if (record.versions.some((item) => item.version === version) && !existsSync(artifactPictureFile(deps, instanceId, artifactId, version))) {
    artifactWritePicture(deps, instanceId, artifactId, version, picture);
  }
}
