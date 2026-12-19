import { cardActionRound } from './card-action.round';
import { CARD_ROUND_SLACK_MS } from './card.constants';
import type * as CardTypes from '../../types/card.types';

export async function cardActionTick(deps: CardTypes.CardServiceDeps): Promise<void> {
  const now = Date.now();

  const due = deps.running().map(({ context }) => context.instanceId).filter((instanceId) => {
    const minutes = deps.refreshOf(instanceId);
    const at = deps.copies.get(instanceId)?.at ?? 0;

    return minutes !== null && !deps.reads.get(instanceId)?.running && now - at >= minutes * 60_000 - CARD_ROUND_SLACK_MS;
  });

  await Promise.all(due.map(async (instanceId) => cardActionRound(deps, { instanceId, isFresh: deps.kept.has(instanceId) })));
}
