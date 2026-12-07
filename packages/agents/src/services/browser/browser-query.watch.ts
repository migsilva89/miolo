import type * as BrowserTypes from '../../types/browser.types';
import type { BrowserJob } from '@miolo/contracts';

export async function* browserQueryWatch(
  { jobs, watchers }: BrowserTypes.BrowserServiceDeps,
  { signal }: BrowserTypes.BrowserWatchParams,
): AsyncGenerator<BrowserJob> {
  const browserListening = new AbortController();

  signal?.addEventListener('abort', () => browserListening.abort(), { once: true });
  watchers.count += 1;
  browserListening.signal.addEventListener('abort', () => {
    watchers.count -= 1;
  }, { once: true });

  yield* new ReadableStream<BrowserJob>({
    start(controller) {
      jobs.addEventListener('job', (event) => {
        // SAFETY: only browserActionRun dispatches 'job' on this target, always as a CustomEvent<BrowserJob>.
        controller.enqueue((event as BrowserTypes.BrowserJobEvent).detail);
      }, { signal: browserListening.signal });
      browserListening.signal.addEventListener('abort', () => controller.close(), { once: true });
    },
    cancel() {
      browserListening.abort();
    },
  });
}
