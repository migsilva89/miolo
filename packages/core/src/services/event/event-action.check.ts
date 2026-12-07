import { eventDrain, eventListeners, eventSpaceRun } from './event.utils';
import type * as EventTypes from '../../types/event.types';
import type { InstanceRunning } from '../../types/instance.types';

export async function eventActionCheck(deps: EventTypes.EventServiceDeps, space: InstanceRunning): Promise<void> {
  const listeners = eventListeners(deps);
  const { instanceId } = space.context;

  if (space.module.events && listeners.some((listener) => listener.on.instanceId === instanceId) && !deps.checking.has(instanceId)) {
    await eventSpaceRun(deps, space, listeners);
  }

  eventDrain(deps);
}
