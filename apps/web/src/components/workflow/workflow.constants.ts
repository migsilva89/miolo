import type * as ContractsTypes from '@miolo/contracts';

export const WORKFLOW_POLL_MS = { running: 2_000, idle: 10_000 } as const;

export const WORKFLOW_SAVE_MS = 600;

export const WORKFLOW_STATE_POLL_MS = 10_000;

export const WORKFLOW_RUN_LABELS = {
  running: 'Running',
  asking: 'Waiting for you',
  done: 'Done',
  failed: 'Failed',
  rejected: 'Rejected',
  stopped: 'Stopped',
  interrupted: 'Interrupted',
} satisfies Record<ContractsTypes.WorkflowRun['status'], string>;
