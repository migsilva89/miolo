import { defineExtension, defineTool } from '@earendil-works/pi-durable';
import { readFile, stat } from 'node:fs/promises';
import { isAbsolute, relative, resolve } from 'node:path';
import { imageToolInput, imageToolParameters } from '../../types/image.types';
import { ATTACHMENT_BYTES_MAX, ATTACHMENT_FILES } from '../attachment/attachment.constants';
import { attachmentPath, attachmentWrite } from '../attachment/attachment.utils';
import { IMAGE_SOURCE_NAMES, IMAGE_TOOL } from './image.constants';
import { imageMake } from './image.utils';
import type * as ImageTypes from '../../types/image.types';

export function imageToolsExtension(deps: ImageTypes.ImageDeps) {
  const imageToolText = (text: string) => ({ output: [{ type: 'text' as const, text }] });

  const imageToolRead = async (path: string): Promise<ImageTypes.ImagePicture | null> => {
    const candidates = [resolve(deps.dir, path), resolve(deps.dir, ATTACHMENT_FILES, path)].filter((candidate) => {
      const inside = relative(deps.dir, candidate);

      return inside && !inside.startsWith('..') && !isAbsolute(inside);
    });

    const found = await Promise.all(candidates.map(async (file) => ({ file, size: (await stat(file).catch(() => null))?.size ?? -1 })));
    const hit = found.find((item) => item.size > 0 && item.size <= ATTACHMENT_BYTES_MAX);
    const mediaType = hit ? Bun.file(hit.file).type.split(';')[0] ?? '' : '';

    return hit && mediaType.startsWith('image/') ? { data: await readFile(hit.file), mediaType } : null;
  };

  const create = defineTool({
    name: IMAGE_TOOL,
    description: 'Make a picture from a description, or change pictures from your folder (such as an attachment the owner sent). '
      + 'The picture is shown to the owner under your reply and kept in the space\'s Media. Uses the owner\'s own connected account; it can take up to two minutes.',
    parameters: imageToolParameters,
    replay: 'unsafe',
    execute: async (params, api) => {
      const { prompt, pictures: paths } = imageToolInput.parse(params);
      const pictures = await Promise.all(paths.map(imageToolRead));
      const missing = paths.filter((_, index) => !pictures[index]);

      if (missing.length > 0) {
        return imageToolText(`Refused: these are not pictures of at most 10 MB in your folder: ${missing.join(', ')}.`);
      }

      const made = await imageMake(deps, { prompt, pictures: pictures.flatMap((picture) => (picture ? [picture] : [])) });

      if (made.kind === 'failed') {
        return imageToolText(`No picture: ${made.reason} Tell the owner; do not try another way.`);
      }

      const conversationId = String(api.conversationId);
      const extension = made.picture.mediaType.split('/')[1]?.replace('jpeg', 'jpg') ?? 'png';

      const attachment = await attachmentWrite({
        dir: deps.dir,
        conversationId,
        name: `picture-${Date.now()}.${extension}`,
        mediaType: made.picture.mediaType,
        data: made.picture.data,
        by: deps.botId,
      });

      return imageToolText(JSON.stringify({
        ...attachment,
        path: attachmentPath(conversationId, attachment),
        madeWith: IMAGE_SOURCE_NAMES[made.source],
      }));
    },
  });

  return defineExtension({ name: 'miolo.images', tools: [create] });
}
