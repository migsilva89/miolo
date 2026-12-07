import { Errors } from '@miolo/errors';
import type * as WorkflowTypes from '../../types/workflow.types';
import type * as ContractsTypes from '@miolo/contracts';

export function workflowActionStop(deps: WorkflowTypes.WorkflowServiceDeps, { workflowId }: ContractsTypes.WorkflowTarget) {
  const active = deps.active.get(workflowId);

  if (!active) {
    throw new Errors.NOT_FOUND({ resource: 'run', resourceId: workflowId });
  }

  active.isStopped = true;

  for (const answer of active.answers.values()) {
    answer(false);
  }
}
