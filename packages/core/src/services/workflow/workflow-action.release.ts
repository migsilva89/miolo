import { workflowScheduleClear } from './workflow-schedule.utils';
import { workflowReadAll, workflowWriteAll } from './workflow.utils';
import type * as WorkflowTypes from '../../types/workflow.types';

export function workflowActionRelease(deps: WorkflowTypes.WorkflowServiceDeps) {
  const spaces = new Set(deps.spaceIds());
  const all = workflowReadAll(deps);
  const gone = new Set(all.filter((workflow) => workflow.instanceId !== null && !spaces.has(workflow.instanceId)).map((workflow) => workflow.id));

  if (gone.size === 0) {
    return;
  }

  const now = Date.now();

  workflowWriteAll(deps, all.map((workflow) => (gone.has(workflow.id) ? { ...workflow, instanceId: null, isEnabled: false, updatedAt: now } : workflow)));

  for (const workflowId of gone) {
    workflowScheduleClear(deps, workflowId);
  }
}
