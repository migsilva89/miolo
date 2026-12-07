import { artifactBoardItems } from './artifact-board.utils';
import { artifactQueryGet } from './artifact-query.get';
import { artifactIsBoard } from './artifact.utils';
import type * as ArtifactTypes from '../../types/artifact.types';
import type * as ContractsTypes from '@miolo/contracts';

export function artifactQueryRead(
  deps: ArtifactTypes.ArtifactServiceDeps,
  input: ContractsTypes.ArtifactGetInput,
): ContractsTypes.Artifact | ArtifactTypes.ArtifactBoardRead {
  const read = artifactQueryGet(deps, input);

  return artifactIsBoard(read.spec) ? { ...read, spec: { items: artifactBoardItems(read.spec.whiteboard.elements) } } : read;
}
