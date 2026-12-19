import { workflowRows } from '../../types/workflow.types';
import { workflowActionRelease } from './workflow-action.release';
import { workflowScheduleArm } from './workflow-schedule.utils';
import { workflowFirstSpace, workflowOwner, workflowReadAll, workflowReadStored, workflowRunSave, workflowRunsRead, workflowWriteAll } from './workflow.utils';
import type * as WorkflowTypes from '../../types/workflow.types';

export function workflowActionStart(deps: WorkflowTypes.WorkflowServiceDeps) {
  const stored = workflowReadStored(deps);

  if (stored.some((row) => row.instanceId === undefined)) {
    const spaces = new Set(deps.spaceIds());

    const filled = workflowRows.safeParse(stored.map((row) => {
      const owner = row.instanceId === undefined ? workflowFirstSpace(row) : workflowOwner(row.instanceId);

      return { ...row, instanceId: row.instanceId === undefined && owner !== null && !spaces.has(owner) ? null : owner };
    }));

    // SAFETY: a row the typed schema refuses leaves the file as it is; reading still gives every row an owner or none.
    if (filled.success) {
      workflowWriteAll(deps, filled.data);
    }
  }

  workflowActionRelease(deps);

  for (const each of workflowReadAll(deps)) {
    for (const run of workflowRunsRead(deps, each.id).filter((candidate) => candidate.status === 'running' || candidate.status === 'asking')) {
      workflowRunSave(deps, {
        ...run,
        status: 'interrupted',
        finishedAt: run.finishedAt ?? Date.now(),
        steps: run.steps.map((step) => (step.status === 'running' || step.status === 'asking' ? { ...step, status: 'failed', error: 'Miolo restarted during this box.' } : step)),
      });
    }

    workflowScheduleArm(deps, each);
  }
}
