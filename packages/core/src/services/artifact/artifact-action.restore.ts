import { artifactAssertCurrent, artifactReadSpec, artifactRecord, artifactWriteVersion } from './artifact.utils';
import type * as ArtifactTypes from '../../types/artifact.types';
import type * as ContractsTypes from '@miolo/contracts';

export function artifactActionRestore(
  deps: ArtifactTypes.ArtifactServiceDeps,
  { instanceId, artifactId, version, fromVersion }: ContractsTypes.ArtifactRestoreInput,
) {
  const record = artifactRecord(deps, instanceId, artifactId);

  artifactAssertCurrent(record, version);
  artifactWriteVersion(deps, instanceId, record, artifactReadSpec(deps, instanceId, record, fromVersion), 'owner');
}
