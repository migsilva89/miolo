import { artifactSummary } from '@miolo/contracts';
import { artifactAssertCurrent, artifactRecord, artifactWriteInPlace, artifactWritePicture, artifactWriteVersion } from './artifact.utils';
import type * as ArtifactTypes from '../../types/artifact.types';
import type * as ContractsTypes from '@miolo/contracts';

export function artifactActionSaveBoard(
  deps: ArtifactTypes.ArtifactServiceDeps,
  { instanceId, artifactId, version, whiteboard, picture }: ContractsTypes.ArtifactSaveBoardInput,
): ContractsTypes.ArtifactSummary {
  const record = artifactRecord(deps, instanceId, artifactId);
  const spec = { whiteboard, state: {} };

  artifactAssertCurrent(record, version);

  if (record.kind === 'whiteboard' && record.versions.at(0)?.by === 'owner') {
    artifactWriteInPlace(deps, instanceId, record, spec, 'owner');
  } else {
    artifactWriteVersion(deps, instanceId, record, spec, 'owner');
  }

  const saved = artifactRecord(deps, instanceId, artifactId);

  artifactWritePicture(deps, instanceId, artifactId, saved.version, picture);

  return artifactSummary.parse(saved);
}
