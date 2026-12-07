import type * as ContractsTypes from '@miolo/contracts';
import type { Node } from '@xyflow/react';

export interface WorkflowSchedulePick {
  kind: 'manual' | 'daily' | 'weekdays' | 'hourly' | 'other';
  time: string;
  hours: number;
}

export interface WorkflowBoxData {
  [field: string]: ContractsTypes.WorkflowNode | ContractsTypes.WorkflowStep | null;
  node: ContractsTypes.WorkflowNode;
  step: ContractsTypes.WorkflowStep | null;
}

export type WorkflowBox = Node<WorkflowBoxData, 'box'>;

export interface WorkflowBoxActions {
  bots: { key: string; instanceId: string; bot: ContractsTypes.BotSummary; space: string }[];
  models: ContractsTypes.ProviderModel[];
  events: ContractsTypes.WorkflowEventSources;
  runId: string | null;
  isRunning: boolean;
  change: (node: ContractsTypes.WorkflowNode) => void;
  runFrom: (nodeId: string) => void;
  answer: (nodeId: string, approve: boolean) => void;
}
