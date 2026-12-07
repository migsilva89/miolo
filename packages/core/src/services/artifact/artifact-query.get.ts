import { artifactSummary } from '@miolo/contracts';
import { artifactReadSpec, artifactRecord } from './artifact.utils';
import type * as ArtifactTypes from '../../types/artifact.types';
import type * as ContractsTypes from '@miolo/contracts';

export function artifactQueryGet(
  deps: ArtifactTypes.ArtifactServiceDeps,
  { instanceId, artifactId, version }: ContractsTypes.ArtifactGetInput,
): ContractsTypes.Artifact {
  const record = artifactRecord(deps, instanceId, artifactId);
  const shown = version ?? record.version;

  return {
    ...artifactSummary.parse(record),
    title: record.versions.find((item) => item.version === shown)?.title ?? record.title,
    version: shown,
    spec: artifactReadSpec(deps, instanceId, record, shown),
  };
}

