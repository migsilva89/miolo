import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { eventStore } from '../../types/event.types';
import { EVENT_CHECK_MS, EVENT_FILE, EVENT_KEYS_KEPT, EVENT_TEXT_MAX, EVENT_WAITING_MAX } from './event.constants';
import type * as EventTypes from '../../types/event.types';
import type { InstanceRunning } from '../../types/instance.types';
import type { ModuleEvent, ModuleEventCheck } from '@miolo/module-kit';

function eventStoreRead(dataDir: string): EventTypes.EventStore {
  const path = join(dataDir, EVENT_FILE);

  return existsSync(path) ? eventStore.parse(JSON.parse(readFileSync(path, 'utf8'))) : eventStore.parse(null);
}

function eventStoreWrite(dataDir: string, store: EventTypes.EventStore) {
  writeFileSync(join(dataDir, EVENT_FILE), JSON.stringify({ since: store.since, keys: store.keys.slice(-EVENT_KEYS_KEPT) }));
}

export function eventListeners(deps: EventTypes.EventServiceDeps): EventTypes.EventListener[] {
  return deps.workflows().flatMap((workflow) => {
    const trigger = workflow.nodes.find((node) => node.kind === 'trigger');

    return workflow.isEnabled && trigger?.kind === 'trigger' && trigger.on ? [{ workflowId: workflow.id, on: trigger.on }] : [];
  });
}

function eventMatches(on: EventTypes.EventListener['on'], instanceId: string, event: ModuleEvent): boolean {
  const haystack = `${event.title}\n${event.text}`.toLowerCase();
  const words = on.words.toLowerCase().split(/[\s,]+/u).filter(Boolean);

  return on.instanceId === instanceId && on.kind === event.kind && words.every((word) => haystack.includes(word));
}

async function eventCheck(space: InstanceRunning, since: string | null): Promise<ModuleEventCheck | null> {
  const { events } = space.module;

  if (!events) {
    return null;
  }

  const late = new Promise<null>((resolve) => {
    setTimeout(() => resolve(null), EVENT_CHECK_MS).unref();
  });

  return Promise.race([Promise.resolve(events.check(space.context, since)), late]);
}

async function eventSpace(deps: EventTypes.EventServiceDeps, space: InstanceRunning, listeners: EventTypes.EventListener[]) {
  const { instanceId, dataDir } = space.context;
  const store = eventStoreRead(dataDir);
  const checked = await eventCheck(space, store.since);

  if (!checked) {
    return;
  }

  const fresh = store.since === null ? [] : checked.events.filter((event) => !store.keys.includes(event.key));

  const current = new Set(checked.events.map((event) => event.key));

  eventStoreWrite(dataDir, { since: checked.since, keys: [...store.keys.filter((key) => !current.has(key)), ...current] });

  for (const event of fresh) {
    for (const listener of listeners.filter((each) => eventMatches(each.on, instanceId, event))) {
      const queued = deps.waiting.get(listener.workflowId) ?? [];

      deps.waiting.set(listener.workflowId, [...queued, `${event.title}\n\n${event.text}`.slice(0, EVENT_TEXT_MAX)].slice(-EVENT_WAITING_MAX));
    }
  }
}

export function eventDrain(deps: EventTypes.EventServiceDeps) {
  if (deps.waiting.size === 0) {
    return;
  }

  const paused = new Set(deps.workflows().filter((workflow) => !workflow.isEnabled).map((workflow) => workflow.id));

  for (const [workflowId, queued] of deps.waiting) {
    const next = queued.at(0);

    if (next === undefined || paused.has(workflowId)) {
      deps.waiting.delete(workflowId);
      continue;
    }

    try {
      deps.start(workflowId, next);
      queued.shift();
    } catch {
      // SAFETY: a workflow that is still running keeps its events waiting for the next tick.
    }
  }
}

export async function eventSpaceRun(deps: EventTypes.EventServiceDeps, space: InstanceRunning, listeners: EventTypes.EventListener[]) {
  const { instanceId } = space.context;

  deps.checking.add(instanceId);

  try {
    await eventSpace(deps, space, listeners);
  } catch {
    // SAFETY: a module whose check fails is asked again at its next round; it never stops the service.
  } finally {
    deps.checking.delete(instanceId);
  }
}
