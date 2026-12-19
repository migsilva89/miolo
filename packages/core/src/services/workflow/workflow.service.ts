import { workflowActionAnswer } from './workflow-action.answer';
import { workflowActionEvals } from './workflow-action.evals';
import { workflowActionRelease } from './workflow-action.release';
import { workflowActionRun } from './workflow-action.run';
import { workflowActionSave } from './workflow-action.save';
import { workflowActionStart } from './workflow-action.start';
import { workflowActionStop } from './workflow-action.stop';
import { workflowActionTestSave } from './workflow-action.test-save';
import { workflowQueryList } from './workflow-query.list';
import { workflowQueryState } from './workflow-query.state';
import { workflowQueryTools } from './workflow-query.tools';
import { workflowScheduleClear } from './workflow-schedule.utils';
import { workflowFind, workflowNotReady, workflowReadAll, workflowRunsRead, workflowWriteAll } from './workflow.utils';
import type * as WorkflowTypes from '../../types/workflow.types';
import type * as ContractsTypes from '@miolo/contracts';

export function makeWorkflowService(params: WorkflowTypes.WorkflowServiceParams) {
  const deps: WorkflowTypes.WorkflowServiceDeps = {
    ...params,
    active: new Map(),
    timers: new Map(),
    nextRuns: new Map(),
    ended: [],
  };

  return {
    actions: {
      start: () => workflowActionStart(deps),
      save: (input: ContractsTypes.WorkflowSaveInput) => workflowActionSave(deps, input),
      remove: ({ workflowId }: ContractsTypes.WorkflowTarget) => {
        workflowFind(deps, workflowId);
        workflowWriteAll(deps, workflowReadAll(deps).filter((each) => each.id !== workflowId));
        workflowScheduleClear(deps, workflowId);
      },
      run: (input: ContractsTypes.WorkflowRunInput) => workflowActionRun(deps, { ...input, trigger: 'manual' }).run,
      runEvent: (workflowId: string, event: string) => {
        const workflow = workflowFind(deps, workflowId);

        if (!workflow.isEnabled || workflowNotReady(workflow) !== null) {
          return;
        }

        workflowActionRun(deps, {
          workflowId,
          fromNodeId: null,
          trigger: 'event',
          event,
        });
      },
      release: () => workflowActionRelease(deps),
      testSave: (input: ContractsTypes.WorkflowTestSaveInput) => workflowActionTestSave(deps, input),
      testRemove: ({ workflowId, testId }: ContractsTypes.WorkflowTestTarget) => {
        const workflow = workflowFind(deps, workflowId);
        const saved = { ...workflow, tests: workflow.tests.filter((test) => test.id !== testId) };

        workflowWriteAll(deps, workflowReadAll(deps).map((each) => (each.id === workflowId ? saved : each)));

        return saved;
      },
      evals: (input: ContractsTypes.WorkflowTarget) => workflowActionEvals(deps, input),
      stop: (input: ContractsTypes.WorkflowTarget) => workflowActionStop(deps, input),
      answer: (input: ContractsTypes.WorkflowAnswerInput) => workflowActionAnswer(deps, input),
      close: () => {
        for (const workflowId of deps.timers.keys()) {
          workflowScheduleClear(deps, workflowId);
        }
      },
    },
    queries: {
      list: () => workflowQueryList(deps),
      get: ({ workflowId }: ContractsTypes.WorkflowTarget) => workflowFind(deps, workflowId),
      runs: ({ workflowId }: ContractsTypes.WorkflowTarget) => {
        workflowFind(deps, workflowId);

        const active = deps.active.get(workflowId)?.run;
        const saved = workflowRunsRead(deps, workflowId);

        return active ? [active, ...saved.filter((run) => run.id !== active.id)] : saved;
      },
      state: () => workflowQueryState(deps),
      tools: (tools: WorkflowTypes.WorkflowToolsParams) => workflowQueryTools(deps, tools),
    },
  };
}

export type WorkflowService = ReturnType<typeof makeWorkflowService>;
