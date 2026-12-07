import { z } from 'zod';
import type { InstanceRunning } from './instance.types';
import type * as ContractsTypes from '@miolo/contracts';

export const eventStore = z.object({
  since: z.string().nullable(),
  keys: z.array(z.string()),
}).catch({ since: null, keys: [] });

export type EventStore = z.infer<typeof eventStore>;

export interface EventServiceParams {
  running: () => InstanceRunning[];
  workflows: () => ContractsTypes.Workflow[];
  start: (workflowId: string, event: string) => void;
}

export interface EventServiceDeps extends EventServiceParams {
  checking: Set<string>;
  waiting: Map<string, string[]>;
  timer: ReturnType<typeof setInterval> | null;
}

export interface EventListener {
  workflowId: string;
  on: ContractsTypes.WorkflowOn;
}
