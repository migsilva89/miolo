import { ARTIFACT, artifactSummary } from '@miolo/contracts';
import { artifactKind, artifactRecord, artifactStoredSpec, artifactWriteVersion } from './artifact.utils';
import type * as ArtifactTypes from '../../types/artifact.types';
import type * as ContractsTypes from '@miolo/contracts';

export function artifactActionCreate(
  deps: ArtifactTypes.ArtifactServiceDeps,
  { instanceId, by, title, emoji, spec }: ArtifactTypes.ArtifactCreate,
): ContractsTypes.ArtifactSummary {
  const now = Date.now();
  const id = crypto.randomUUID();
  const stored = artifactStoredSpec(spec);

  artifactWriteVersion(deps, instanceId, {
    id,
    title,
    emoji: emoji ?? ARTIFACT.emojiDefault,
    kind: artifactKind(stored),
    version: 1,
    createdAt: now,
    updatedAt: now,
    createdBy: by,
    updatedBy: by,
    versions: [],
  }, stored, by);

  return artifactSummary.parse(artifactRecord(deps, instanceId, id));
}
