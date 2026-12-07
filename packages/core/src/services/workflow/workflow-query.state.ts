import { workflowReadAll } from './workflow.utils';
import type * as WorkflowTypes from '../../types/workflow.types';
import type * as ContractsTypes from '@miolo/contracts';

export function workflowQueryState(deps: WorkflowTypes.WorkflowServiceDeps): ContractsTypes.WorkflowState {
  const workflows = workflowReadAll(deps);

  return {
    asking: [...deps.active.values()].flatMap(({ run, answers }) => [...answers.keys()].map((nodeId) => {
      const node = workflows.find((each) => each.id === run.workflowId)?.nodes.find((each) => each.id === nodeId);

      return {
        runId: run.id,
        workflowId: run.workflowId,
        workflowName: run.workflowName,
        nodeId,
        question: node?.kind === 'approval' ? node.question : '',
      };
    })),
    ended: deps.ended,
  };
}
