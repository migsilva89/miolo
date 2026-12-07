import { resizeImage } from '@earendil-works/pi-coding-agent';
import { defineExtension, defineTool } from '@earendil-works/pi-durable';
import { screenCaptureInput, screenCaptureParameters, screenNoParameters } from '../../types/screen.types';
import { attachmentPath, attachmentWrite } from '../attachment/attachment.utils';
import { SCREEN_CAPTURE_TOOL, SCREEN_LIST_TOOL, SCREEN_MACOS_DENIED, SCREEN_SIDE_MAX } from './screen.constants';
import { screenDisplays, screenIsAllowed, screenShoot, screenWindows } from './screen.utils';
import type { ScreenDeps } from '../../types/screen.types';

export function screenToolsExtension(deps: ScreenDeps) {
  const screenToolText = (text: string) => ({ output: [{ type: 'text' as const, text }] });

  const list = defineTool({
    name: SCREEN_LIST_TOOL,
    description: 'List the owner\'s displays and open windows (id, app, title, size), to choose what screen_capture should look at.',
    parameters: screenNoParameters,
    replay: 'safe',
    execute: async () => {
      const isAllowed = screenIsAllowed(false);

      return screenToolText(JSON.stringify({
        displays: screenDisplays(),
        windows: screenWindows(),
        note: isAllowed ? null : SCREEN_MACOS_DENIED,
      }));
    },
  });

  const capture = defineTool({
    name: SCREEN_CAPTURE_TOOL,
    description: 'Take a picture of one display or one window from screen_list. The owner is asked every time. The picture is shown in the chat and kept in the space\'s Media.',
    parameters: screenCaptureParameters,
    replay: 'unsafe',
    execute: async (params, api) => {
      if (!screenIsAllowed(true)) {
        return screenToolText(SCREEN_MACOS_DENIED);
      }

      const shot = await screenShoot(screenCaptureInput.parse(params));

      if (shot.kind === 'failed') {
        return screenToolText(shot.reason);
      }

      const conversationId = String(api.conversationId);

      const attachment = await attachmentWrite({
        dir: deps.dir,
        conversationId,
        name: `screen-${Date.now()}.png`,
        mediaType: 'image/png',
        data: shot.png,
        by: deps.botId,
      });

      const resized = await resizeImage(shot.png, 'image/png', { maxWidth: SCREEN_SIDE_MAX, maxHeight: SCREEN_SIDE_MAX });

      const text = JSON.stringify({
        of: shot.name,
        path: attachmentPath(conversationId, attachment),
        width: resized?.width,
        height: resized?.height,
      });

      return {
        output: [
          { type: 'text' as const, text },
          ...(resized ? [{ type: 'image' as const, data: resized.data, mimeType: resized.mimeType }] : []),
        ],
      };
    },
  });

  return defineExtension({ name: 'miolo.screen', tools: [list, capture] });
}
