import { artifactSummary } from '@miolo/contracts';
import { artifactActionNewBoard } from './artifact-action.new-board';
import { artifactActionRestore } from './artifact-action.restore';
import { artifactActionSaveBoard } from './artifact-action.save-board';
import { artifactActionSaveImage } from './artifact-action.save-image';
import { artifactActionSavePicture } from './artifact-action.save-picture';
import { artifactActionUpdate } from './artifact-action.update';
import { artifactQueryGet } from './artifact-query.get';
import { artifactQueryTools } from './artifact-query.tools';
import { artifactRecord, artifactRecords, artifactRemoveDir, artifactSizeBy } from './artifact.utils';
import type * as ArtifactTypes from '../../types/artifact.types';
import type * as ContractsTypes from '@miolo/contracts';

export function makeArtifactService(deps: ArtifactTypes.ArtifactServiceDeps) {
  return {
    actions: {
      rename: ({ instanceId, artifactId, title }: ContractsTypes.ArtifactRenameInput) => {
        artifactActionUpdate(deps, {
          instanceId,
          artifactId,
          title,
          version: artifactRecord(deps, instanceId, artifactId).version,
          by: 'owner',
        });
      },
      saveState: ({ instanceId, artifactId, version, state }: ContractsTypes.ArtifactSaveStateInput) => {
        artifactActionUpdate(deps, {
          instanceId,
          artifactId,
          version,
          state,
          by: 'owner',
        });
      },
      newBoard: (input: ContractsTypes.ArtifactNewBoardInput) => artifactActionNewBoard(deps, input),
      saveBoard: (input: ContractsTypes.ArtifactSaveBoardInput) => artifactActionSaveBoard(deps, input),
      savePicture: (input: ContractsTypes.ArtifactSavePictureInput) => artifactActionSavePicture(deps, input),
      saveImage: (input: ContractsTypes.ArtifactTarget) => artifactActionSaveImage(deps, input),
      restore: (input: ContractsTypes.ArtifactRestoreInput) => artifactActionRestore(deps, input),
      remove: ({ instanceId, artifactId }: ContractsTypes.ArtifactTarget) => artifactRemoveDir(deps, instanceId, artifactId),
    },
    queries: {
      list: ({ instanceId }: ContractsTypes.InstanceTarget) => artifactRecords(deps, instanceId).map((record) => artifactSummary.parse(record)),
      sizeBy: (input: ArtifactTypes.ArtifactSizeParams) => artifactSizeBy(deps, input),
      get: (input: ContractsTypes.ArtifactGetInput) => artifactQueryGet(deps, input),
      versions: ({ instanceId, artifactId }: ContractsTypes.ArtifactTarget) => artifactRecord(deps, instanceId, artifactId).versions,
      tools: (params: ArtifactTypes.ArtifactToolsParams) => artifactQueryTools(deps, params),
    },
  };
}

export type ArtifactService = ReturnType<typeof makeArtifactService>;
