import { ARTIFACT } from '@miolo/contracts';
import { artifactActionCreate } from './artifact-action.create';
import type * as ArtifactTypes from '../../types/artifact.types';
import type * as ContractsTypes from '@miolo/contracts';

export function artifactActionNewBoard(
  deps: ArtifactTypes.ArtifactServiceDeps,
  { instanceId, title }: ContractsTypes.ArtifactNewBoardInput,
): ContractsTypes.ArtifactSummary {
  return artifactActionCreate(deps, {
    instanceId,
    by: 'owner',
    title: title ?? ARTIFACT.boardTitle,
    emoji: ARTIFACT.boardEmoji,
    spec: { items: [] },
  });
}
