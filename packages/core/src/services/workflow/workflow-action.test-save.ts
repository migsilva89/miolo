import { WORKFLOW_TESTS_MAX } from '@miolo/contracts';
import { Errors } from '@miolo/errors';
import { randomUUID } from 'node:crypto';
import { workflowDownstream, workflowFind, workflowForward, workflowReadAll, workflowRunsRead, workflowWriteAll } from './workflow.utils';
import type * as WorkflowTypes from '../../types/workflow.types';
import type * as ContractsTypes from '@miolo/contracts';

export function workflowActionTestSave(
  deps: WorkflowTypes.WorkflowServiceDeps,
  { workflowId, runId, fromNodeId, name, rule }: ContractsTypes.WorkflowTestSaveInput,
): ContractsTypes.Workflow {
  const workflow = workflowFind(deps, workflowId);
  const run = workflowRunsRead(deps, workflowId).find((each) => each.id === runId);

  if (run?.status !== 'done') {
    throw new Errors.VALIDATION_ERROR({ fields: { runId: { message: 'Save a test from a run that finished.' } } });
  }

  if (!workflow.nodes.some((node) => node.id === fromNodeId)) {
    throw new Errors.NOT_FOUND({ resource: 'box', resourceId: fromNodeId });
  }

  if (workflow.tests.length >= WORKFLOW_TESTS_MAX) {
    throw new Errors.VALIDATION_ERROR({ fields: { tests: { message: `A workflow keeps at most ${WORKFLOW_TESTS_MAX} tests.` } } });
  }

  const again = workflowDownstream(workflowForward(workflow), fromNodeId);

  const saved: ContractsTypes.Workflow = {
    ...workflow,
    tests: [...workflow.tests, {
      id: randomUUID(),
      name,
      fromNodeId,
      rule,
      saved: run.steps.filter((step) => !again.has(step.nodeId) && (step.status === 'done' || step.status === 'skipped')),
      lastResult: null,
    }],
  };

  workflowWriteAll(deps, workflowReadAll(deps).map((each) => (each.id === workflowId ? saved : each)));

  return saved;
}
