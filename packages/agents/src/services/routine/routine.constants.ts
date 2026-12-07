import { defineDoc } from '@earendil-works/pi-durable';
import type { RoutineDocument } from '../../types/routine.types';

export const ROUTINE = {
  task: 'miolo.routine',
  tasks: 'miolo.routines',
  tools: 'miolo.routine-tools',
  message: 'miolo.routine-message',
  note: 'miolo.routine-note',
  proposal: 'miolo.routine-proposal',
} as const;

export const ROUTINE_PROPOSED = new Set(['bot_routine_create', 'bot_routine_update', 'bot_routine_remove']);

export const ROUTINE_FAILURES_TO_PAUSE = 3;

export const ROUTINE_NOT_FAILURES = new Set(['aborted', 'reset', 'closed', 'stale']);

export const ROUTINE_QUIET = '[SILENT]';

export const ROUTINE_QUIET_RULE = `If the run finds nothing worth telling the owner, answer exactly ${ROUTINE_QUIET} and nothing else; never do that when something failed or needs them.`;

export const routineDocument = defineDoc<RoutineDocument>({
  kind: 'miolo.routines',
  version: 1,
  scope: 'conversation',
  history: 'latest',
  fork: 'initial',
  initial: () => ({ routines: {} }),
  checkpointWhen: () => false,
});
