import { eventActionCheck } from './event-action.check';
import { eventQuerySources } from './event-query.sources';
import { EVENT_TICK_MS } from './event.constants';
import { eventDrain } from './event.utils';
import type * as EventTypes from '../../types/event.types';
import type { InstanceRunning } from '../../types/instance.types';

export function makeEventService(params: EventTypes.EventServiceParams) {
  const deps: EventTypes.EventServiceDeps = {
    ...params,
    checking: new Set(),
    waiting: new Map(),
    timer: null,
  };

  deps.timer = setInterval(() => eventDrain(deps), EVENT_TICK_MS);
  deps.timer.unref();

  return {
    actions: {
      check: async (space: InstanceRunning) => eventActionCheck(deps, space),
      close: () => {
        if (deps.timer) {
          clearInterval(deps.timer);
        }
      },
    },
    queries: {
      sources: () => eventQuerySources(deps),
    },
  };
}

export type EventService = ReturnType<typeof makeEventService>;
