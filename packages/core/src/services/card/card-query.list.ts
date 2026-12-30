import { BOT_NO_SPACE } from '@miolo/contracts';
import { CARD_NO_STATE, CARD_OFF } from './card.constants';
import { cardProblemState, cardRefreshOf, cardShown, cardStateOf } from './card.utils';
import type * as CardTypes from '../../types/card.types';
import type { InstanceSummary } from '@miolo/contracts';

export function cardQueryList(deps: CardTypes.CardServiceDeps): InstanceSummary[] {
  const { running, problems, disabled, ids, place, peek, bots } = deps;
  const order = new Map(ids().map((id, index) => [id, index]));
  const loose = bots(BOT_NO_SPACE);

  const spaces = [
    ...running().map(({ module, context }) => ({
      id: context.instanceId,
      module: module.definition.id,
      label: context.label,
      enabled: true,
      parts: [...module.parts],
      writes: (module.tools ?? []).filter((tool) => tool.writes === true).map((tool) => tool.name),
      state: cardShown(cardStateOf(deps, context.instanceId), bots(context.instanceId)),
      place: place(context.instanceId),
      ...peek(context.instanceId),
      refresh: cardRefreshOf(deps, context.instanceId),
      dataAt: deps.dataAt.get(context.instanceId) ?? null,
      changedAt: deps.changedAt.get(context.instanceId) ?? null,
      bots: bots(context.instanceId),
    })),
    ...problems().map((problem) => ({
      id: problem.instanceId,
      module: problem.module,
      label: problem.label,
      enabled: true,
      parts: [],
      writes: [],
      state: cardProblemState(problem),
      place: place(problem.instanceId),
      ...peek(problem.instanceId),
      refresh: null,
      dataAt: null,
      changedAt: null,
      bots: [],
    })),
    ...disabled().map((instance) => ({
      id: instance.instanceId,
      module: instance.module,
      label: instance.label,
      enabled: false,
      parts: [],
      writes: [],
      state: CARD_OFF,
      place: place(instance.instanceId),
      ...peek(instance.instanceId),
      refresh: null,
      dataAt: null,
      changedAt: null,
      bots: [],
    })),
  ].sort((left, right) => (order.get(left.id) ?? order.size) - (order.get(right.id) ?? order.size));

  return [
    ...spaces,
    ...(loose.length > 0 ? [{
      id: BOT_NO_SPACE,
      module: BOT_NO_SPACE,
      label: 'Bots without a space',
      shortLabel: null,
      enabled: true,
      parts: [],
      writes: [],
      state: cardShown(CARD_NO_STATE, loose),
      place: null,
      peek: null,
      isPeekOn: false,
      folder: null,
      colour: null,
      tint: 'medium' as const,
      isTintOn: false,
      refresh: null,
      dataAt: null,
      changedAt: null,
      bots: loose,
    }] : []),
  ];
}
