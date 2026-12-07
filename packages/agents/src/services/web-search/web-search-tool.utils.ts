import { defineExtension, defineTool } from '@earendil-works/pi-durable';
import { webSearchToolInput, webSearchToolParameters } from '../../types/web-search.types';
import { WEB_SEARCH_TOOL } from './web-search.constants';
import { webSearchRun } from './web-search.utils';
import type { WebSearchDeps } from '../../types/web-search.types';

export function webSearchToolsExtension(deps: WebSearchDeps) {
  const search = defineTool({
    name: WEB_SEARCH_TOOL,
    description: 'Search the web. Returns a list of results with title, url and snippet, and a short answer when the search gives one.',
    parameters: webSearchToolParameters,
    replay: 'safe',
    execute: async (params) => ({ output: [{ type: 'text' as const, text: await webSearchRun(deps, webSearchToolInput.parse(params)) }] }),
  });

  return defineExtension({ name: 'miolo.web-search', tools: [search] });
}
