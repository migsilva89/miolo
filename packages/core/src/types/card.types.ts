import type { InstanceProblem, InstanceRunning, InstanceSleeping } from './instance.types';
import type * as ContractsTypes from '@miolo/contracts';

export interface CardServiceDeps {
  running: () => InstanceRunning[];
  problems: () => InstanceProblem[];
  disabled: () => InstanceSleeping[];
  ids: () => string[];
  place: (instanceId: string) => ContractsTypes.InstancePlace | null;
  peek: (instanceId: string) => { shortLabel: string | null; peek: ContractsTypes.InstancePeek | null; isPeekOn: boolean; folder: string | null; colour: ContractsTypes.InstanceSummary['colour']; tint: ContractsTypes.InstanceTint; isTintOn: boolean };
  bots: (instanceId: string) => ContractsTypes.BotSummary[];
  onRefreshed: () => Promise<void>;
  refreshOf: (instanceId: string) => number | null;
  onRound: (space: InstanceRunning) => Promise<void>;
  states: Map<string, ContractsTypes.CardState>;
  shown: Map<string, string>;
  frames: EventTarget;
  copies: Map<string, CardCopy>;
  reads: Map<string, CardReads>;
  dataAt: Map<string, number>;
  changedAt: Map<string, number>;
  freshNext: Set<string>;
  runs: Set<string>;
  late: Map<string, CardLate[]>;
  kept: Map<string, CardKept[]>;
}

export interface CardKept {
  at: number;
  changes: ContractsTypes.CardChange[];
}

export interface CardKeptRead {
  data: ContractsTypes.CardData;
  since: number;
  isFresh: boolean;
}

export interface CardChangedParams extends CardTargetParams {
  changes: ContractsTypes.CardChange[];
  at: number;
}

export interface CardLate {
  at: number;
  end: number | null;
}

export interface CardReads {
  running: Promise<ContractsTypes.CardState | null> | null;
  queued: Promise<ContractsTypes.CardState | null> | null;
}

export type CardServiceSources = Pick<CardServiceDeps, 'running' | 'problems' | 'disabled' | 'place' | 'peek' | 'bots' | 'onRefreshed' | 'refreshOf' | 'onRound' | 'ids'>;

export interface CardCopy {
  at: number;
  since: number;
  data: ContractsTypes.CardData;
  failure: Error | null;
}

export interface CardRefreshParams {
  moduleId?: string;
}

export interface CardTargetParams {
  instanceId: string;
}

export interface CardRoundOptions {
  isFresh?: boolean;
}

export interface CardRoundParams extends CardTargetParams, CardRoundOptions {}

export interface CardWatchParams {
  signal?: AbortSignal;
}

export type CardFrameEvent = CustomEvent<ContractsTypes.CardFrame>;
