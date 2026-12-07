import { cardData } from '@miolo/contracts';
import { Errors } from '@miolo/errors';
import { cardActionRound } from './card-action.round';
import type * as CardTypes from '../../types/card.types';
import type { CardData } from '@miolo/contracts';

export async function cardQueryData(deps: CardTypes.CardServiceDeps, { instanceId }: CardTypes.CardTargetParams): Promise<CardData> {
  const instance = deps.running().find((candidate) => candidate.context.instanceId === instanceId);

  if (!instance) {
    throw new Errors.NOT_FOUND({ resource: 'instance', resourceId: instanceId });
  }

  if (deps.refreshOf(instanceId) === null) {
    return cardData.parse(await instance.module.data?.(instance.context, { isFresh: deps.freshNext.delete(instanceId) }) ?? null);
  }

  if (!deps.copies.has(instanceId)) {
    await cardActionRound(deps, { instanceId });
  }

  const copy = deps.copies.get(instanceId);

  if (copy?.failure) {
    throw copy.failure;
  }

  return cardData.parse(copy?.data ?? null);
}
