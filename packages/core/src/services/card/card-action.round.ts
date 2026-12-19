import { Errors } from '@miolo/errors';
import { cardEmit, cardKept, cardStamp, cardStateOf, cardStateRead } from './card.utils';
import type * as CardTypes from '../../types/card.types';
import type { CardState } from '@miolo/contracts';

export async function cardActionRound(deps: CardTypes.CardServiceDeps, { instanceId, isFresh = false }: CardTypes.CardRoundParams): Promise<CardState | null> {
  const cardSpace = () => deps.running().find(({ context }) => context.instanceId === instanceId);

  if (!cardSpace()) {
    return null;
  }

  const entry = deps.reads.get(instanceId) ?? { running: null, queued: null };

  deps.reads.set(instanceId, entry);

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
        cardStamp(deps.changedAt, instanceId);
      }

      cardStamp(deps.dataAt, instanceId);

      return state;
    }

    const since = Date.now();
    const state = await cardStateRead(space, { isFresh: isFreshRead });
    const copy: CardTypes.CardCopy = { at: 0, since, data: null, failure: null };

    try {
      copy.data = cardKept(deps, instanceId, {
        data: await space.module.data?.(space.context, { isFresh: isFreshRead }) ?? null,
        since,
        isFresh: isFreshRead,
      });
    } catch (error) {
      copy.failure = error instanceof Error ? error : new Errors.INTERNAL_ERROR({ internal: String(error) });
    }

    await deps.onRound(space);

    if (!cardIsSame()) {
      return cardAgain();
    }

    copy.at = cardStamp(deps.dataAt, instanceId);
    deps.copies.set(instanceId, copy);

    if (isFreshRead) {
      cardStamp(deps.changedAt, instanceId);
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
