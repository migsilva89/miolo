import { artifactCreateFields, artifactSummary, artifactUpdateFields } from '@miolo/contracts';
import { isAppError } from '@miolo/errors';
import { artifactGetFields, artifactNoInput } from '../../types/artifact.types';
import { artifactActionCreate } from './artifact-action.create';
import { artifactActionUpdate } from './artifact-action.update';
import { artifactQueryRead } from './artifact-query.read';
import { ARTIFACT_BLOCKS } from './artifact.constants';
import { artifactPictureSeen, artifactRecords } from './artifact.utils';
import type * as ArtifactTypes from '../../types/artifact.types';
import type { BotTarget } from '@miolo/agents';
import type { z } from 'zod';

export function artifactQueryTools(deps: ArtifactTypes.ArtifactServiceDeps, { name, spaces }: ArtifactTypes.ArtifactToolsParams): BotTarget['tools'] {
  const artifactTool = <Input extends z.ZodObject>(
    toolName: string,
    description: string,
    input: Input,
    run: ArtifactTypes.ArtifactToolRun<z.infer<Input>>,
    see?: ArtifactTypes.ArtifactToolSee<z.infer<Input>>,
  ) => {
    const { $schema: _dialect, ...parameters } = input.toJSONSchema({ io: 'input' });

    return {
      name: toolName,
      description,
      parameters,
      writes: false,
      isOwn: true,
      ask: () => '',
      run: async (args: ArtifactTypes.ArtifactToolArgs) => {
        try {
          const parsed = input.parse(args);
          const text = JSON.stringify(run(parsed));
          const images = await see?.(parsed) ?? [];

          return images.length > 0 ? { text, images } : text;
        } catch (error) {
          if (isAppError(error)) {
            return `Refused: ${error.internal}`;
          }

          throw error;
        }
      },
    };
  };

  const artifactWrite: typeof artifactTool = (...params) => ({ ...artifactTool(...params), writes: true });

  const artifactSpaceTools = ({ instanceId, label, prefix }: ArtifactTypes.ArtifactToolSpace) => {
    const of = prefix ? ` Artifacts of the space "${label}".` : '';

    return [
      artifactTool(`${prefix}artifact_list`, `List the space's artifacts (pages, charts, diagrams), newest first, without their content.${of}`, artifactNoInput, () => (
        artifactRecords(deps, instanceId).map((record) => artifactSummary.parse(record))
      )),
      artifactTool(`${prefix}artifact_get`, `Read an artifact, or one of its earlier versions, with its content and the answers the owner gave in it. A whiteboard comes as its list of shapes, with a picture of it when there is one, so you also see what the owner drew by hand. An HTML page or mock comes with a picture of how it draws, once Miolo's window has shown that version (its scripts do not run in the picture); check a mock on that picture.${of}`, artifactGetFields, (input) => (
        artifactQueryRead(deps, { instanceId, ...input })
      ), (input) => artifactPictureSeen(deps, { instanceId, ...input })),
      artifactWrite(
        `${prefix}artifact_create`,
        `Make an artifact the owner sees beside the chat, kept in the space. Prefer blocks (see artifact_blocks); use spec.html only for what blocks cannot do, following the HTML rules in your instructions.${of}`,
        artifactCreateFields,
        (input) => artifactActionCreate(deps, {
          instanceId,
          by: name,
          ...input,
        }),
      ),
      artifactWrite(
        `${prefix}artifact_update`,
        `Change an artifact: its title, emoji or whole spec, or, for a whiteboard, some of its shapes with board. Pass the version you read last; after a conflict, read it again. Keeps the earlier versions.${of}`,
        artifactUpdateFields,
        (input) => artifactActionUpdate(deps, {
          instanceId,
          by: name,
          ...input,
        }),
      ),
    ];
  };

  return [
    artifactTool('artifact_blocks', 'List the blocks an artifact can be built from, with their properties.', artifactNoInput, () => ARTIFACT_BLOCKS),
    ...spaces.flatMap(artifactSpaceTools),
  ];
}
