import type * as CardTypes from '../../types/card.types';
import type { CardFrame } from '@miolo/contracts';

export async function* cardQueryWatch({ frames }: CardTypes.CardServiceDeps, { signal }: CardTypes.CardWatchParams): AsyncGenerator<CardFrame> {
  const cardListening = new AbortController();

  signal?.addEventListener('abort', () => cardListening.abort(), { once: true });

  yield* new ReadableStream<CardFrame>({
    start(controller) {
      frames.addEventListener('frame', (event) => {
        // SAFETY: only cardEmit dispatches 'frame' on this target, always as a CustomEvent<CardFrame>.
        controller.enqueue((event as CardTypes.CardFrameEvent).detail);
      }, { signal: cardListening.signal });
      cardListening.signal.addEventListener('abort', () => controller.close(), { once: true });
    },
    cancel() {
      cardListening.abort();
    },
  });
}
