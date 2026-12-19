import { cardChangesApply } from '@miolo/contracts';
import { cardActionRound } from './card-action.round';
import { cardEmit, cardStamp, cardStateOf } from './card.utils';
import type * as CardTypes from '../../types/card.types';

export function cardActionChanged(deps: CardTypes.CardServiceDeps, { instanceId, changes, at }: CardTypes.CardChangedParams): void {
  if (changes.length === 0) {
    void cardActionRound(deps, { instanceId, isFresh: true }).catch(() => null);

    return;
  }

  if (!deps.running().some(({ context }) => context.instanceId === instanceId)) {
    return;
  }

  const copy = deps.copies.get(instanceId);

  if (copy) {
    deps.kept.set(instanceId, [...deps.kept.get(instanceId) ?? [], { at, changes }]);
    deps.copies.set(instanceId, {
      ...copy,
      since: Math.max(copy.since, at),
      data: cardChangesApply(copy.data, changes),
    });
  } else {
    deps.freshNext.add(instanceId);
  }

  cardStamp(deps.dataAt, instanceId);
  cardStamp(deps.changedAt, instanceId);
  cardEmit(deps, instanceId, cardStateOf(deps, instanceId));
}
