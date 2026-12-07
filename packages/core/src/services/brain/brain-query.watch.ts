import type * as BrainTypes from '../../types/brain.types';
import type { BrainGraph } from '@miolo/contracts';

export async function* brainQueryWatch({ current, frames }: BrainTypes.BrainServiceDeps, { signal }: BrainTypes.BrainWatchParams): AsyncGenerator<BrainGraph> {
  const brainListening = new AbortController();

  signal?.addEventListener('abort', () => brainListening.abort(), { once: true });

  yield current.graph;
  yield* new ReadableStream<BrainGraph>({
    start(controller) {
      frames.addEventListener('frame', (event) => {
        // SAFETY: only brainActionRefresh dispatches 'frame' on this target, always as a CustomEvent<BrainGraph>.
        controller.enqueue((event as BrainTypes.BrainFrameEvent).detail);
      }, { signal: brainListening.signal });
      brainListening.signal.addEventListener('abort', () => controller.close(), { once: true });
    },
    cancel() {
      brainListening.abort();
    },
  });
}
