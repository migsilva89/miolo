import { Errors } from '@miolo/errors';
import type * as WorkflowTypes from '../../types/workflow.types';
import type * as ContractsTypes from '@miolo/contracts';

export function workflowActionAnswer(deps: WorkflowTypes.WorkflowServiceDeps, { runId, nodeId, approve }: ContractsTypes.WorkflowAnswerInput) {
  const answer = [...deps.active.values()].find((active) => active.run.id === runId)?.answers.get(nodeId);

  if (!answer) {
    throw new Errors.NOT_FOUND({ resource: 'approval', resourceId: nodeId });
  }

  answer(approve);
}
