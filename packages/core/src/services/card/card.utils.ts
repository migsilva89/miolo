import { errorsReason } from '@miolo/errors';
import { CARD_NO_STATE, CARD_STARTING } from './card.constants';
import type * as CardTypes from '../../types/card.types';
import type { InstanceProblem, InstanceRunning } from '../../types/instance.types';
import type { BotSummary, CardRefresh, CardState } from '@miolo/contracts';
import type { ModuleReadOptions } from '@miolo/module-kit';

export function cardShown(state: CardState, bots: BotSummary[]): CardState {
  const asking = bots.find((bot) => bot.asking);

  return asking ? { level: 'needs-you', reason: `${asking.name} is asking you` } : state;
}

export function cardRefreshOf({ refreshOf, copies, reads }: CardTypes.CardServiceDeps, instanceId: string): CardRefresh | null {
  const minutes = refreshOf(instanceId);

  return minutes === null ? null : { minutes, at: copies.get(instanceId)?.at ?? null, isRunning: Boolean(reads.get(instanceId)?.running) };
}

export async function cardStateRead({ module, context }: InstanceRunning, options: ModuleReadOptions): Promise<CardState> {
  try {
    return await (module.state?.(context, options) ?? CARD_NO_STATE);
  } catch (error) {
    return { level: 'broken', reason: errorsReason(error) };
  }
}

export function cardEmit(deps: CardTypes.CardServiceDeps, instanceId: string, state: CardState): void {
  const { states, shown, frames, bots, running, dataAt, changedAt } = deps;
  const summaries = bots(instanceId);
  const label = running().find(({ context }) => context.instanceId === instanceId)?.context.label ?? null;

  const frame = {
    instanceId,
    label,
    state: cardShown(state, summaries),
    bots: summaries,
    refresh: cardRefreshOf(deps, instanceId),
    dataAt: dataAt.get(instanceId) ?? null,
    changedAt: changedAt.get(instanceId) ?? null,
  };

  const key = JSON.stringify(frame);

  states.set(instanceId, state);

  if (shown.get(instanceId) !== key) {
    shown.set(instanceId, key);
    frames.dispatchEvent(new CustomEvent('frame', { detail: frame }));
  }
}

export function cardStateOf({ states }: CardTypes.CardServiceDeps, instanceId: string): CardState {
  return states.get(instanceId) ?? CARD_STARTING;
}

export function cardProblemState({ reason, isOff }: InstanceProblem): CardState {
  return { level: isOff ? 'calm' : 'broken', reason };
}
