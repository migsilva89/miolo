import { workflowScheduleArm } from './workflow-schedule.utils';
import { workflowReadAll, workflowRunSave, workflowRunsRead } from './workflow.utils';
import type * as WorkflowTypes from '../../types/workflow.types';

export function workflowActionStart(deps: WorkflowTypes.WorkflowServiceDeps) {
  for (const workflow of workflowReadAll(deps)) {
    for (const run of workflowRunsRead(deps, workflow.id).filter((each) => each.status === 'running' || each.status === 'asking')) {
      workflowRunSave(deps, {
        ...run,
        status: 'interrupted',
        finishedAt: run.finishedAt ?? Date.now(),
        steps: run.steps.map((step) => (step.status === 'running' || step.status === 'asking' ? { ...step, status: 'failed', error: 'Miolo restarted during this box.' } : step)),
      });
    }

    workflowScheduleArm(deps, workflow);
  }
}
