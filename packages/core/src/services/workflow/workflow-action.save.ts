import { Errors } from '@miolo/errors';
import { randomUUID } from 'node:crypto';
import { workflowScheduleArm } from './workflow-schedule.utils';
import { workflowCheck, workflowReadAll, workflowWriteAll } from './workflow.utils';
import type * as WorkflowTypes from '../../types/workflow.types';
import type * as ContractsTypes from '@miolo/contracts';

export function workflowActionSave(deps: WorkflowTypes.WorkflowServiceDeps, { id, ...fields }: ContractsTypes.WorkflowSaveInput): ContractsTypes.Workflow {
  workflowCheck(fields);

  const all = workflowReadAll(deps);
  const now = Date.now();
  const existing = id === null ? undefined : all.find((each) => each.id === id);

  if (id !== null && !existing) {
    throw new Errors.NOT_FOUND({ resource: 'workflow', resourceId: id });
  }

  const saved: ContractsTypes.Workflow = {
    ...fields,
    id: existing?.id ?? randomUUID(),
    tests: existing?.tests ?? [],
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };

  workflowWriteAll(deps, existing ? all.map((each) => (each.id === saved.id ? saved : each)) : [...all, saved]);
  workflowScheduleArm(deps, saved);

  return saved;
}
