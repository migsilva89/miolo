import { useEffect } from 'react';
import { browserRun } from '../components/browser/browser-run.utils';
import { browserIsAvailable } from '../components/browser/browser.utils';
import { rpc } from '../services/rpc/rpc.client';
import type { BrowserJob } from '@miolo/contracts';

const BROWSER_JOBS_RETRY_MS = 1500;

async function browserJobAnswer(job: BrowserJob) {
  const outcome = await browserRun(job);

  await rpc.browser.answer({ id: job.id, ...outcome }).catch(() => undefined);
}

export function useBrowserJobs() {
  useEffect(() => {
    if (!browserIsAvailable()) {
      return;
    }

    const watching = new AbortController();

    const browserJobsKeep = async (): Promise<void> => {
      try {
        for await (const job of await rpc.browser.watch(undefined, { signal: watching.signal })) {
          void browserJobAnswer(job);
        }
      } catch {
        await Promise.resolve();
      }

      if (!watching.signal.aborted) {
        await new Promise<void>((resolve) => {
          setTimeout(resolve, BROWSER_JOBS_RETRY_MS);
        });
        await browserJobsKeep();
      }
    };

    void browserJobsKeep();

    return () => watching.abort();
  }, []);
}
