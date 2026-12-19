import { BOT_NO_SPACE, WORKFLOW_RUNS_KEPT } from '@miolo/contracts';
import { Errors } from '@miolo/errors';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { workflowRunsStored, workflowStored } from '../../types/workflow.types';
import { WORKFLOW_FILE, WORKFLOW_RUNS_FOLDER } from './workflow.constants';
import type * as WorkflowTypes from '../../types/workflow.types';
import type * as ContractsTypes from '@miolo/contracts';

function workflowWriteText(file: string, text: string) {
  mkdirSync(join(file, '..'), { recursive: true });
  writeFileSync(`${file}.tmp`, text);
  renameSync(`${file}.tmp`, file);
}

function workflowReadText(file: string): string {
  return existsSync(file) ? readFileSync(file, 'utf8') : 'null';
}

function workflowRunsFile(deps: WorkflowTypes.WorkflowServiceDeps, workflowId: string) {
  return join(deps.dataDir, WORKFLOW_RUNS_FOLDER, `${workflowId}.json`);
}

export function workflowReadStored(deps: WorkflowTypes.WorkflowServiceDeps): WorkflowTypes.WorkflowStoredRow[] {
  try {
    return workflowStored.parse(JSON.parse(workflowReadText(join(deps.dataDir, WORKFLOW_FILE)))).workflows;
  } catch {
    return [];
  }
}

export function workflowOwner(instanceId: string | null | undefined): string | null {
  return instanceId && instanceId !== BOT_NO_SPACE ? instanceId : null;
}

export function workflowReadAll(deps: WorkflowTypes.WorkflowServiceDeps): ContractsTypes.Workflow[] {
  return workflowReadStored(deps).map((row) => ({ ...row, instanceId: workflowOwner(row.instanceId) }));
}

export function workflowFirstSpace({ nodes, edges }: Pick<ContractsTypes.Workflow, 'nodes' | 'edges'>): string | null {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const trigger = nodes.find((node) => node.kind === 'trigger');
  const seen = new Set(trigger ? [trigger.id] : []);
  const pending = [...seen];

  for (let nodeId = pending.shift(); nodeId !== undefined; nodeId = pending.shift()) {
    const node = byId.get(nodeId);

    if (node?.kind === 'bot' && node.botId) {
      return workflowOwner(node.instanceId);
    }

    for (const edge of edges.filter((each) => each.from === nodeId && !seen.has(each.to))) {
      seen.add(edge.to);
      pending.push(edge.to);
    }
  }

  return null;
}

export function workflowWriteAll(deps: WorkflowTypes.WorkflowServiceDeps, workflows: ContractsTypes.Workflow[]) {
  workflowWriteText(join(deps.dataDir, WORKFLOW_FILE), `${JSON.stringify({ workflows }, null, 2)}\n`);
}

export function workflowFind(deps: WorkflowTypes.WorkflowServiceDeps, workflowId: string): ContractsTypes.Workflow {
  const found = workflowReadAll(deps).find((each) => each.id === workflowId);

  if (!found) {
    throw new Errors.NOT_FOUND({ resource: 'workflow', resourceId: workflowId });
  }

  return found;
}

export function workflowRunsRead(deps: WorkflowTypes.WorkflowServiceDeps, workflowId: string): ContractsTypes.WorkflowRun[] {
  try {
    return workflowRunsStored.parse(JSON.parse(workflowReadText(workflowRunsFile(deps, workflowId))));
  } catch {
    return [];
  }
}

export function workflowRunSave(deps: WorkflowTypes.WorkflowServiceDeps, run: ContractsTypes.WorkflowRun) {
  const kept = workflowRunsRead(deps, run.workflowId).filter((each) => each.id !== run.id);

  workflowWriteText(workflowRunsFile(deps, run.workflowId), `${JSON.stringify([run, ...kept].slice(0, WORKFLOW_RUNS_KEPT), null, 2)}\n`);
}

function workflowProblem(message: string): never {
  throw new Errors.VALIDATION_ERROR({ fields: { nodes: { message } } });
}

export function workflowBackEdges({ nodes, edges }: Pick<ContractsTypes.Workflow, 'nodes' | 'edges'>): Set<string> {
  const back = new Set<string>();
  const seen = new Set<string>();
  const walking = new Set<string>();
  const ordered = [...nodes].sort((left, right) => Number(right.kind === 'trigger') - Number(left.kind === 'trigger'));

  const workflowVisit = (nodeId: string) => {
    seen.add(nodeId);
    walking.add(nodeId);

    for (const edge of edges.filter((each) => each.from === nodeId)) {
      if (walking.has(edge.to)) {
        back.add(edge.id);
      } else if (!seen.has(edge.to)) {
        workflowVisit(edge.to);
      }
    }

    walking.delete(nodeId);
  };

  for (const node of ordered.filter((each) => !seen.has(each.id))) {
    if (!seen.has(node.id)) {
      workflowVisit(node.id);
    }
  }

  return back;
}

export function workflowForward(workflow: Pick<ContractsTypes.Workflow, 'nodes' | 'edges'>): Pick<ContractsTypes.Workflow, 'edges'> {
  const back = workflowBackEdges(workflow);

  return { edges: workflow.edges.filter((edge) => !back.has(edge.id)) };
}

export function workflowDownstream(workflow: Pick<ContractsTypes.Workflow, 'edges'>, fromNodeId: string): Set<string> {
  const reached = new Set([fromNodeId]);
  const pending = [fromNodeId];

  for (let nodeId = pending.pop(); nodeId !== undefined; nodeId = pending.pop()) {
    for (const edge of workflow.edges.filter((each) => each.from === nodeId && !reached.has(each.to))) {
      reached.add(edge.to);
      pending.push(edge.to);
    }
  }

  return reached;
}

export function workflowCheck({ nodes, edges }: Pick<ContractsTypes.Workflow, 'nodes' | 'edges'>) {
  const byId = new Map(nodes.map((node) => [node.id, node]));

  if (byId.size !== nodes.length) {
    workflowProblem('Two boxes share one id.');
  }

  if (nodes.filter((node) => node.kind === 'trigger').length !== 1) {
    workflowProblem('A workflow has exactly one trigger.');
  }

  for (const edge of edges) {
    const from = byId.get(edge.from);
    const to = byId.get(edge.to);

    if (!from || !to || from.id === to.id || to.kind === 'trigger' || from.kind === 'end') {
      workflowProblem('A wire joins two boxes that cannot be joined.');
    }

    if ((from.kind === 'condition') !== (edge.branch !== null)) {
      workflowProblem('Only a condition\'s wires say yes or no, and each of them must.');
    }
  }

  const back = workflowBackEdges({ nodes, edges });

  if (edges.some((edge) => back.has(edge.id) && byId.get(edge.from)?.kind !== 'condition')) {
    workflowProblem('Only a condition\'s wire may lead back to a box before it.');
  }
}

export function workflowNextRunAt(deps: WorkflowTypes.WorkflowServiceParams, workflow: ContractsTypes.Workflow, after: number): number | null {
  const trigger = workflow.nodes.find((node) => node.kind === 'trigger');

  if (!workflow.isEnabled || trigger?.kind !== 'trigger' || trigger.schedule === null) {
    return null;
  }

  try {
    const at = deps.nextRunAt(trigger.schedule, after);

    return trigger.schedule.kind === 'once' && at <= after ? null : at;
  } catch {
    return null;
  }
}

export function workflowLastEvent(deps: WorkflowTypes.WorkflowServiceDeps, workflow: ContractsTypes.Workflow): string {
  const trigger = workflow.nodes.find((node) => node.kind === 'trigger');
  const last = workflowRunsRead(deps, workflow.id).find((run) => run.trigger === 'event');

  return last?.steps.find((step) => step.nodeId === trigger?.id)?.output ?? '';
}

export function workflowNotReady({ nodes, edges }: Pick<ContractsTypes.Workflow, 'nodes' | 'edges'>): string | null {
  const trigger = nodes.find((node) => node.kind === 'trigger');

  if (!trigger || !edges.some((edge) => edge.from === trigger.id)) {
    return 'Nothing is wired to the trigger yet, so there is nothing to run.';
  }

  const isEmpty = nodes.some((node) => (node.kind === 'bot' && (!node.botId || !node.task.trim()))
    || (node.kind === 'condition' && !node.rule.trim())
    || (node.kind === 'approval' && !node.question.trim()));

  return isEmpty ? 'A box is still empty: give each bot box a bot and a task, each condition a rule and each approval a question.' : null;
}

export function workflowCheckReady(workflow: Pick<ContractsTypes.Workflow, 'nodes' | 'edges'>) {
  const problem = workflowNotReady(workflow);

  if (problem !== null) {
    workflowProblem(problem);
  }
}
