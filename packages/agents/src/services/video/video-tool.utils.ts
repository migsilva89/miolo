import { defineExtension, defineTool } from '@earendil-works/pi-durable';
import { videoToolInput, videoToolParameters } from '../../types/video.types';
import { VIDEO_TOOL } from './video.constants';
import { videoRead } from './video.utils';
import type { VideoDeps } from '../../types/video.types';

export function videoToolsExtension(deps: VideoDeps) {
  const read = defineTool({
    name: VIDEO_TOOL,
    description: 'Watch a video: give a link (YouTube, Vimeo, X, a video file on the web) or a video file in your folder. '
      + 'Returns its title, length, description and captions as text, and frames spread over it as pictures. The first use installs the video reader, which takes a minute.',
    parameters: videoToolParameters,
    replay: 'safe',
    execute: async (params) => {
      const input = videoToolInput.parse(params);

      if ((input.url === undefined) === (input.path === undefined)) {
        return { output: [{ type: 'text' as const, text: 'Give either url or path, not both and not neither.' }] };
      }

      const result = await videoRead(deps, input);

      if (result.kind === 'failed') {
        return { output: [{ type: 'text' as const, text: result.reason }] };
      }

      return {
        output: [
          { type: 'text' as const, text: JSON.stringify(result.brief) },
          ...result.images.map((image) => ({ type: 'image' as const, data: image.jpeg, mimeType: 'image/jpeg' })),
        ],
      };
    },
  });

  return defineExtension({ name: 'miolo.video', tools: [read] });
}
