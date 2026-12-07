import { defineExtension, defineTool } from '@earendil-works/pi-durable';
import { webReadToolInput, webReadToolParameters } from '../../types/web-read.types';
import { WEB_READ_TOOL } from './web-read.constants';
import { webReadRun } from './web-read.utils';
import type { WebReadDeps } from '../../types/web-read.types';

export function webReadToolsExtension(deps: WebReadDeps) {
  const read = defineTool({
    name: WEB_READ_TOOL,
    description: 'Read a public web page without the browser: returns its title, address and main text (menus and ads left out), 20 000 characters at a time. '
      + 'When the page needs a sign-in or its scripts, it says so; then use the browser.',
    parameters: webReadToolParameters,
    replay: 'safe',
    execute: async (params) => {
      const { url, from } = webReadToolInput.parse(params);

      return { output: [{ type: 'text' as const, text: await webReadRun(deps, url, from) }] };
    },
  });

  return defineExtension({ name: 'miolo.web-read', tools: [read] });
}
