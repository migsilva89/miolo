import { workflowActionRun } from './workflow-action.run';
import { WORKFLOW_TIMER_MAX_MS } from './workflow.constants';
import { workflowNextRunAt, workflowReadAll } from './workflow.utils';
import type * as WorkflowTypes from '../../types/workflow.types';
import type * as ContractsTypes from '@miolo/contracts';

export function workflowScheduleClear(deps: WorkflowTypes.WorkflowServiceDeps, workflowId: string) {
  clearTimeout(deps.timers.get(workflowId));
  deps.timers.delete(workflowId);
  deps.nextRuns.delete(workflowId);
}

export function workflowScheduleArm(deps: WorkflowTypes.WorkflowServiceDeps, workflow: ContractsTypes.Workflow) {
  workflowScheduleClear(deps, workflow.id);

  const at = workflowNextRunAt(deps, workflow, Date.now());

  if (at === null) {
    return;
  }

  deps.nextRuns.set(workflow.id, at);

  const timer = setTimeout(() => {
    const current = workflowReadAll(deps).find((each) => each.id === workflow.id);

    if (!current) {
      return;
    }

    if (Date.now() >= at && !deps.active.has(current.id)) {
      try {
        void workflowActionRun(deps, {
          workflowId: current.id,
          fromNodeId: null,
          trigger: 'schedule',
        }).walked;
      } catch {
        deps.nextRuns.delete(current.id);
      }
    }

    workflowScheduleArm(deps, current);
  }, Math.max(0, Math.min(at - Date.now(), WORKFLOW_TIMER_MAX_MS)));

  timer.unref();
  deps.timers.set(workflow.id, timer);
}
