import { cardData } from '@miolo/contracts';
import { Errors } from '@miolo/errors';
import { cardActionRound } from './card-action.round';
import { cardReadAt } from './card.utils';
import type * as CardTypes from '../../types/card.types';
import type { CardDataRead } from '@miolo/contracts';

export async function cardQueryData(deps: CardTypes.CardServiceDeps, { instanceId }: CardTypes.CardTargetParams): Promise<CardDataRead> {
  const instance = deps.running().find((candidate) => candidate.context.instanceId === instanceId);

  if (!instance) {
    throw new Errors.NOT_FOUND({ resource: 'instance', resourceId: instanceId });
  }

  if (deps.refreshOf(instanceId) === null) {
    const since = Date.now();
    const data = cardData.parse(await instance.module.data?.(instance.context, { isFresh: deps.freshNext.delete(instanceId) }) ?? null);

    return { data, at: cardReadAt(deps, instanceId, since) };
  }

  if (!deps.copies.has(instanceId)) {
    await cardActionRound(deps, { instanceId });
  }

  const copy = deps.copies.get(instanceId);

  if (copy?.failure) {
    throw copy.failure;
  }

  return { data: cardData.parse(copy?.data ?? null), at: cardReadAt(deps, instanceId, copy?.since ?? 0) };
}
