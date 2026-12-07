import { Errors, errorsReason } from '@miolo/errors';
import { randomUUID } from 'node:crypto';
import { workflowActionRun } from './workflow-action.run';
import { workflowFind, workflowReadAll, workflowWriteAll } from './workflow.utils';
import type * as WorkflowTypes from '../../types/workflow.types';
import type * as ContractsTypes from '@miolo/contracts';

export function workflowActionEvals(deps: WorkflowTypes.WorkflowServiceDeps, { workflowId }: ContractsTypes.WorkflowTarget) {
  const workflow = workflowFind(deps, workflowId);

  if (deps.active.has(workflowId)) {
    throw new Errors.CONFLICT({ internal: 'This workflow is already running.' });
  }

  if (workflow.tests.length === 0) {
    throw new Errors.VALIDATION_ERROR({ fields: { tests: { message: 'Save a test from a run first.' } } });
  }

  const workflowEvalsText = (run: ContractsTypes.WorkflowRun) => workflow.nodes.flatMap((node) => {
    const output = run.steps.find((step) => step.nodeId === node.id && step.status === 'done')?.output;

    if (node.kind !== 'bot' || !output) {
      return [];
    }

    const name = node.instanceId && node.botId ? deps.botName({ instanceId: node.instanceId, botId: node.botId }) : null;

    return [`${name ?? 'A bot'}:\n${output}`];
  }).join('\n\n');

  const workflowEvalsVerdict = async (test: ContractsTypes.WorkflowTest, run: ContractsTypes.WorkflowRun): Promise<WorkflowTypes.WorkflowTestResult> => {
    const base = { runId: run.id, at: Date.now() };
    const model = deps.defaultModel();

    if (run.status !== 'done') {
      return { ...base, status: 'failed', reason: run.steps.find((step) => step.status === 'failed')?.error ?? `The run ended as ${run.status}.` };
    }

    if (!model) {
      return { ...base, status: 'failed', reason: 'Set a default model in Settings to check tests.' };
    }

    const isPassed = await deps.decide({
      model,
      rule: test.rule,
      text: workflowEvalsText(run),
    }).catch(() => false);

    return { ...base, status: isPassed ? 'passed' : 'failed', reason: isPassed ? 'The rule holds.' : 'The rule does not hold for what the bots produced.' };
  };

  const workflowEvalsOne = async (test: ContractsTypes.WorkflowTest): Promise<WorkflowTypes.WorkflowTestResult> => {
    try {
      const started = workflowActionRun(deps, {
        workflowId,
        fromNodeId: test.fromNodeId,
        trigger: 'test',
        saved: test.saved,
      });

      await started.walked;

      return await workflowEvalsVerdict(test, started.run);
    } catch (error) {
      return {
        status: 'failed',
        reason: errorsReason(error),
        runId: randomUUID(),
        at: Date.now(),
      };
    }
  };

  const workflowEvalsNext = async (index: number): Promise<void> => {
    const test = workflow.tests.at(index);

    if (!test) {
      return;
    }

    const lastResult = await workflowEvalsOne(test);

    workflowWriteAll(deps, workflowReadAll(deps).map((each) => (each.id === workflowId ? {
      ...each,
      tests: each.tests.map((kept) => (kept.id === test.id ? { ...kept, lastResult } : kept)),
    } : each)));

    await workflowEvalsNext(index + 1);
  };

  void workflowEvalsNext(0);
}
