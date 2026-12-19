import { cardChangesApply } from '@miolo/contracts';
import { errorsReason } from '@miolo/errors';
import { CARD_NO_STATE, CARD_STARTING } from './card.constants';
import type * as CardTypes from '../../types/card.types';
import type { InstanceProblem, InstanceRunning } from '../../types/instance.types';
import type * as ContractsTypes from '@miolo/contracts';
import type { ModuleReadOptions } from '@miolo/module-kit';

export function cardShown(state: ContractsTypes.CardState, bots: ContractsTypes.BotSummary[]): ContractsTypes.CardState {
  const asking = bots.find((bot) => bot.asking);

  return asking ? { level: 'needs-you', reason: `${asking.name} is asking you` } : state;
}

export function cardRefreshOf({ refreshOf, copies, reads }: CardTypes.CardServiceDeps, instanceId: string): ContractsTypes.CardRefresh | null {
  const minutes = refreshOf(instanceId);

  return minutes === null ? null : { minutes, at: copies.get(instanceId)?.at ?? null, isRunning: Boolean(reads.get(instanceId)?.running) };
}

export async function cardStateRead({ module, context }: InstanceRunning, options: ModuleReadOptions): Promise<ContractsTypes.CardState> {
  try {
    return await (module.state?.(context, options) ?? CARD_NO_STATE);
  } catch (error) {
    return { level: 'broken', reason: errorsReason(error) };
  }
}

export function cardEmit(deps: CardTypes.CardServiceDeps, instanceId: string, state: ContractsTypes.CardState): void {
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

export function cardStateOf({ states }: CardTypes.CardServiceDeps, instanceId: string): ContractsTypes.CardState {
  return states.get(instanceId) ?? CARD_STARTING;
}

export function cardProblemState({ reason, isOff }: InstanceProblem): ContractsTypes.CardState {
  return { level: isOff ? 'calm' : 'broken', reason };
}

export function cardReadAt(deps: CardTypes.CardServiceDeps, instanceId: string, since: number): number {
  const late = (deps.late.get(instanceId) ?? []).filter((entry) => entry.end === null || since < entry.end);

  if (late.length === 0) {
    deps.late.delete(instanceId);

    return since;
  }

  deps.late.set(instanceId, late);

  return Math.min(since, ...late.map((entry) => entry.at - 1));
}

export function cardStamp(map: Map<string, number>, instanceId: string): number {
  const at = Math.max(Date.now(), (map.get(instanceId) ?? 0) + 1);

  map.set(instanceId, at);

  return at;
}

export function cardKept(deps: CardTypes.CardServiceDeps, instanceId: string, read: CardTypes.CardKeptRead): ContractsTypes.CardData {
  const kept = (deps.kept.get(instanceId) ?? []).filter((entry) => !read.isFresh || read.since <= entry.at);

  if (kept.length === 0) {
    deps.kept.delete(instanceId);

    return read.data;
  }

  deps.kept.set(instanceId, kept);

  return kept.reduce((data, entry) => cardChangesApply(data, entry.changes), read.data);
}
