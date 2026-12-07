import type * as ModuleTypes from '../../types/module.types';
import type { ModuleLookRequest } from '@miolo/contracts';

export function moduleLookDispatch(state: ModuleTypes.ModuleServiceState) {
  const listener = [...state.lookListeners.entries()].at(-1);

  if (!listener) {
    return;
  }

  const [listenerId, send] = listener;

  for (const [id, look] of state.looks) {
    if (look.listener === null) {
      look.listener = listenerId;
      send({
        id,
        instanceId: look.instanceId,
        tab: look.tab,
        width: look.width,
        click: look.click,
        parts: look.parts,
      });
    }
  }
}

export async function* moduleLookWatch(
  state: ModuleTypes.ModuleServiceState,
  { signal }: ModuleTypes.ModuleLookWatchParams,
): AsyncGenerator<ModuleLookRequest> {
  const listenerId = state.lookListenerNext;
  const listening = new AbortController();

  state.lookListenerNext += 1;
  signal?.addEventListener('abort', () => listening.abort(), { once: true });

  yield* new ReadableStream<ModuleLookRequest>({
    start(controller) {
      state.lookListeners.set(listenerId, (request) => controller.enqueue(request));
      listening.signal.addEventListener('abort', () => {
        state.lookListeners.delete(listenerId);

        for (const look of state.looks.values()) {
          if (look.listener === listenerId) {
            look.listener = null;
          }
        }

        moduleLookDispatch(state);
        controller.close();
      }, { once: true });
      moduleLookDispatch(state);
    },
    cancel() {
      listening.abort();
    },
  });
}
