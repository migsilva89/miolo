import { workflowReadAll, workflowRunsRead } from './workflow.utils';
import type * as WorkflowTypes from '../../types/workflow.types';
import type * as ContractsTypes from '@miolo/contracts';

export function workflowQueryList(deps: WorkflowTypes.WorkflowServiceDeps): ContractsTypes.WorkflowSummary[] {
  return workflowReadAll(deps).map((workflow) => {
    const last = deps.active.get(workflow.id)?.run ?? workflowRunsRead(deps, workflow.id).at(0);

    return {
      ...workflow,
      nextRunAt: deps.nextRuns.get(workflow.id) ?? null,
      lastRun: last === undefined ? null : {
        id: last.id,
        status: last.status,
        startedAt: last.startedAt,
        finishedAt: last.finishedAt,
      },
    };
  });
}
