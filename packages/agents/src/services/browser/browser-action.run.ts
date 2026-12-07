import { randomUUID } from 'node:crypto';
import { BROWSER_JOB_TIMEOUT_MS, BROWSER_NO_WINDOW } from './browser.constants';
import type * as BrowserTypes from '../../types/browser.types';

export async function browserActionRun(deps: BrowserTypes.BrowserServiceDeps, params: BrowserTypes.BrowserRunParams): Promise<BrowserTypes.BrowserOutcome> {
  if (deps.watchers.count === 0) {
    return { result: null, error: BROWSER_NO_WINDOW };
  }

  const id = randomUUID();

  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      deps.pending.delete(id);
      resolve({ result: null, error: 'The page did not answer in time.' });
    }, BROWSER_JOB_TIMEOUT_MS);

    deps.pending.set(id, { resolve, timer });
    deps.jobs.dispatchEvent(new CustomEvent('job', { detail: { id, ...params } }));
  });
}
