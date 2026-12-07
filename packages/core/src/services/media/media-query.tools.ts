import { isAppError } from '@miolo/errors';
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { mediaGetInput, mediaNoInput } from '../../types/media.types';
import { MEDIA_COPIES, MEDIA_PICTURE_TYPES } from './media.constants';
import { mediaFind, mediaFound } from './media.utils';
import type * as MediaTypes from '../../types/media.types';
import type { BotTool } from '@miolo/agents';
import type { z } from 'zod';

export function mediaQueryTools(deps: MediaTypes.MediaServiceDeps, { dir, spaces }: MediaTypes.MediaToolsParams): BotTool[] {
  const mediaTool = <Input extends z.ZodObject>(name: string, description: string, input: Input, run: MediaTypes.MediaToolRun<z.infer<Input>>): BotTool => {
    const { $schema: _dialect, ...parameters } = input.toJSONSchema({ io: 'input' });

    return {
      name,
      description,
      parameters,
      writes: false,
      isOwn: true,
      ask: () => '',
      run: async (args) => {
        try {
          return run(input.parse(args));
        } catch (error) {
          if (isAppError(error)) {
            return `Refused: ${error.internal}`;
          }

          throw error;
        }
      },
    };
  };

  const mediaWrite: typeof mediaTool = (...params) => ({ ...mediaTool(...params), writes: true });

  const mediaSpaceTools = ({ instanceId, label, prefix }: MediaTypes.MediaToolSpace) => {
    const of = prefix ? ` Files of the space "${label}".` : '';

    return [
      mediaTool(
        `${prefix}media_list`,
        `List the files sent in this space's chats, by the owner to any of its bots and by the bots to the owner, newest first.${of}`,
        mediaNoInput,
        () => JSON.stringify(mediaFound(deps, instanceId).map(({ file }) => file)),
      ),
      mediaWrite(
        `${prefix}media_get`,
        `Copy one of the space's files into your folder, to read it or work on it with a command. Answers with its path in your folder; an image also comes as a picture.${of}`,
        mediaGetInput,
        ({ fileId }) => {
          const { file, path } = mediaFind(deps, instanceId, fileId);
          const copy = join(MEDIA_COPIES, file.id, file.name);

          mkdirSync(join(dir, MEDIA_COPIES, file.id), { recursive: true });
          copyFileSync(path, join(dir, copy));

          const text = JSON.stringify({ ...file, path: copy });

          return MEDIA_PICTURE_TYPES.has(file.mediaType) ? { text, images: [{ data: readFileSync(path).toString('base64'), mimeType: file.mediaType }] } : text;
        },
      ),
    ];
  };

  return spaces.flatMap(mediaSpaceTools);
}
