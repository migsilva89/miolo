import { cardActionRound } from './card-action.round';
import { cardEmit, cardProblemState, cardStateOf } from './card.utils';
import type * as CardTypes from '../../types/card.types';
import type { InstanceRunning } from '../../types/instance.types';

export async function cardActionRefresh(deps: CardTypes.CardServiceDeps, { moduleId }: CardTypes.CardRefreshParams = {}): Promise<void> {
  const { running, problems, states, shown, copies, dataAt, changedAt, reads, freshNext, late, kept } = deps;

  const current = new Set([...running().map(({ context }) => context.instanceId), ...problems().map(({ instanceId }) => instanceId)]);

  for (const instanceId of states.keys()) {
    if (!current.has(instanceId)) {
      states.delete(instanceId);
      shown.delete(instanceId);
      copies.delete(instanceId);
      dataAt.delete(instanceId);
      changedAt.delete(instanceId);
      reads.delete(instanceId);
      freshNext.delete(instanceId);
      late.delete(instanceId);
      kept.delete(instanceId);
    }
  }

  for (const problem of problems()) {
    cardEmit(deps, problem.instanceId, cardProblemState(problem));
  }

  const cardSpaceRefresh = async (space: InstanceRunning) => {
    const { instanceId } = space.context;

    if (space.module.definition.id === moduleId) {
      copies.delete(instanceId);
      await cardActionRound(deps, { instanceId, isFresh: true });
    } else if (deps.refreshOf(instanceId) === null) {
      await cardActionRound(deps, { instanceId });
    } else if (copies.has(instanceId)) {
      cardEmit(deps, instanceId, cardStateOf(deps, instanceId));
    } else {
      await cardActionRound(deps, { instanceId });
    }
  };

  await Promise.all(running().map(cardSpaceRefresh));

  await deps.onRefreshed();
}
