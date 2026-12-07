import { artifactSummary } from '@miolo/contracts';
import { Errors } from '@miolo/errors';
import { artifactBoardApply } from './artifact-board.utils';
import { artifactAssertCurrent, artifactIsBoard, artifactReadSpec, artifactRecord, artifactStoredSpec, artifactWriteRecord, artifactWriteVersion } from './artifact.utils';
import type * as ArtifactTypes from '../../types/artifact.types';
import type * as ContractsTypes from '@miolo/contracts';

export function artifactActionUpdate(deps: ArtifactTypes.ArtifactServiceDeps, change: ArtifactTypes.ArtifactChange): ContractsTypes.ArtifactSummary {
  const { instanceId, artifactId, version, by } = change;
  const record = artifactRecord(deps, instanceId, artifactId);

  artifactAssertCurrent(record, version);

  const named = {
    ...record,
    title: change.title ?? record.title,
    emoji: change.emoji ?? record.emoji,
  };

  const artifactNextSpec = (): ContractsTypes.ArtifactSpec | undefined => {
    if (change.spec) {
      return artifactStoredSpec(change.spec);
    }

    if (!change.board) {
      return change.state ? { ...artifactReadSpec(deps, instanceId, record), state: change.state } : undefined;
    }

    const current = artifactReadSpec(deps, instanceId, record);

    if (!artifactIsBoard(current)) {
      const message = 'This artifact is not a whiteboard; change it with spec instead of board.';

      throw new Errors.VALIDATION_ERROR({ internal: message, fields: { board: { message } } });
    }

    return {
      ...current,
      whiteboard: {
        ...current.whiteboard,
        elements: artifactBoardApply(current.whiteboard.elements, change.board),
      },
    };
  };

  const spec = artifactNextSpec();

  if (spec) {
    artifactWriteVersion(deps, instanceId, named, spec, by);
  } else {
    artifactWriteRecord(deps, instanceId, {
      ...named,
      updatedAt: Date.now(),
      updatedBy: by,
    });
  }

  return artifactSummary.parse(artifactRecord(deps, instanceId, artifactId));
}
