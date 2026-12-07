import { browserActionAnswer } from './browser-action.answer';
import { browserActionRun } from './browser-action.run';
import { browserQueryWatch } from './browser-query.watch';
import type * as BrowserTypes from '../../types/browser.types';
import type { BrowserAnswer } from '@miolo/contracts';

export function makeBrowserService() {
  const deps: BrowserTypes.BrowserServiceDeps = { jobs: new EventTarget(), pending: new Map(), watchers: { count: 0 } };

  return {
    actions: {
      run: async (params: BrowserTypes.BrowserRunParams) => browserActionRun(deps, params),
      answer: (answer: BrowserAnswer) => browserActionAnswer(deps, answer),
    },
    queries: {
      watch: (params: BrowserTypes.BrowserWatchParams) => browserQueryWatch(deps, params),
    },
  };
}

export type BrowserService = ReturnType<typeof makeBrowserService>;
