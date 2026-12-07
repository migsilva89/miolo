import { Errors } from '@miolo/errors';
import { cardEmit, cardStateOf, cardStateRead } from './card.utils';
import type * as CardTypes from '../../types/card.types';
import type { CardState } from '@miolo/contracts';

export async function cardActionRound(deps: CardTypes.CardServiceDeps, { instanceId, isFresh = false }: CardTypes.CardRoundParams): Promise<CardState | null> {
  const cardSpace = () => deps.running().find(({ context }) => context.instanceId === instanceId);

  if (!cardSpace()) {
    return null;
  }

  const entry = deps.reads.get(instanceId) ?? { running: null, queued: null };

  deps.reads.set(instanceId, entry);

  const cardStamp = (map: Map<string, number>) => {
    const at = Math.max(Date.now(), (map.get(instanceId) ?? 0) + 1);

    map.set(instanceId, at);

    return at;
  };

  const cardRead = async (isFreshRead: boolean, attempt = 0): Promise<CardState | null> => {
    const space = cardSpace();

    if (!space) {
      return null;
    }

    const cardAgain = async () => (attempt < 2 && cardSpace() ? cardRead(isFreshRead, attempt + 1) : null);

    const cardIsSame = () => deps.running().some((candidate) => candidate.context === space.context && candidate.module === space.module);

    if (deps.refreshOf(instanceId) === null) {
      const state = await cardStateRead(space, { isFresh: isFreshRead });

      if (!cardIsSame()) {
        return cardAgain();
      }

      if (isFreshRead) {
        deps.freshNext.add(instanceId);
        cardStamp(deps.changedAt);
      }

      cardStamp(deps.dataAt);

      return state;
    }

    const state = await cardStateRead(space, { isFresh: isFreshRead });
    const copy: CardTypes.CardCopy = { at: 0, data: null, failure: null };

    try {
      copy.data = await space.module.data?.(space.context, { isFresh: isFreshRead }) ?? null;
    } catch (error) {
      copy.failure = error instanceof Error ? error : new Errors.INTERNAL_ERROR({ internal: String(error) });
    }

    await deps.onRound(space);

    if (!cardIsSame()) {
      return cardAgain();
    }

    copy.at = cardStamp(deps.dataAt);
    deps.copies.set(instanceId, copy);

    if (isFreshRead) {
      cardStamp(deps.changedAt);
    }

    return state;
  };

  const cardReadStart = (isFreshRead: boolean): Promise<CardState | null> => {
    const read = cardRead(isFreshRead).finally(() => {
      if (entry.running === read) {
        entry.running = null;
      }
    });

    entry.running = read;

    if (deps.refreshOf(instanceId) !== null) {
      cardEmit(deps, instanceId, cardStateOf(deps, instanceId));
    }

    void read.then((state) => {
      if (state) {
        cardEmit(deps, instanceId, state);
      } else if (deps.states.has(instanceId)) {
        cardEmit(deps, instanceId, cardStateOf(deps, instanceId));
      }
    }, () => undefined);

    return read;
  };

  if (!isFresh) {
    return entry.running ?? entry.queued ?? cardReadStart(false);
  }

  if (entry.queued) {
    return entry.queued;
  }

  const { running } = entry;

  if (!running) {
    return cardReadStart(true);
  }

  const queued = running.catch(() => null).then(async () => {
    entry.queued = null;

    return cardReadStart(true);
  });

  entry.queued = queued;

  return queued;
}
