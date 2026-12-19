import { workflowToolCreateInput, workflowToolListInput, workflowToolUpdateInput } from '../../types/workflow.types';
import { workflowActionSave } from './workflow-action.save';
import { workflowQueryList } from './workflow-query.list';
import { workflowToolMake, workflowToolNodes, workflowToolSay, workflowToolSummary, workflowToolTriggerNode, workflowToolTriggerOf } from './workflow-tool.utils';
import { workflowFind, workflowOwner } from './workflow.utils';
import type * as WorkflowTypes from '../../types/workflow.types';
import type { BotTool } from '@miolo/agents';

export function workflowQueryTools(deps: WorkflowTypes.WorkflowServiceDeps, { instanceId, sources }: WorkflowTypes.WorkflowToolsParams): BotTool[] {
  const owner = workflowOwner(instanceId);

  const list = workflowToolMake({
    name: 'workflow_list',
    description: 'List Miolo\'s workflows (a trigger, then boxes that run in order: bots, conditions, the owner\'s approval, an end), the space each lives in (spaceId, null for none) and the events each space can start one with.',
    input: workflowToolListInput,
    ask: null,
    run: () => JSON.stringify({
      workflows: workflowQueryList(deps).map((summary) => workflowToolSummary(workflowFind(deps, summary.id))),
      events: sources().map((source) => ({ spaceId: source.instanceId, space: source.label, kinds: source.kinds })),
    }),
  });

  const create = workflowToolMake({
    name: 'workflow_create',
    description: 'Create a workflow: when a space event happens or on a schedule, run boxes in order. A bot box can be any bot, with or without a space '
      + '(spaceId "~"), so a space event can wake a bot outside it. The owner approves it first. Use workflow_list for event kinds and bot_list for bots.',
    input: workflowToolCreateInput,
    ask: ({ name, trigger, steps }) => `Create the workflow "${name}"? It runs ${workflowToolSay(trigger, steps)}.`,
    run: ({ name, trigger, steps }) => {
      const saved = workflowActionSave(deps, {
        id: null,
        name,
        isEnabled: true,
        instanceId: owner,
        ...workflowToolNodes(trigger, steps),
      });

      const where = owner === null ? 'in Workflows, at the top of the home screen' : 'in this space\'s Workflows tab, and in Workflows at the top of the home screen';

      return `Created "${saved.name}" (${saved.id}). The owner can see and change it ${where}.`;
    },
  });

  const update = workflowToolMake({
    name: 'workflow_update',
    description: 'Change a workflow: rename it, pause or resume it (isEnabled), or replace its trigger or its boxes. The owner approves it first.',
    input: workflowToolUpdateInput,
    ask: ({ workflowId, name, isEnabled, trigger, steps }) => {
      const changes = [
        name ? `rename it "${name}"` : null,
        isEnabled === false ? 'pause it' : null,
        isEnabled === true ? 'turn it on' : null,
        trigger || steps ? 'replace what it does' : null,
      ].filter(Boolean).join(', ');

      return `Change the workflow "${workflowFind(deps, workflowId).name}": ${changes || 'nothing'}?`;
    },
    run: ({ workflowId, name, isEnabled, trigger, steps }) => {
      const current = workflowFind(deps, workflowId);
      const rebuilt = steps ? workflowToolNodes(trigger ?? workflowToolTriggerOf(current), steps) : null;

      const nodes = rebuilt?.nodes ?? current.nodes.map((node) => (node.kind === 'trigger' && trigger ? workflowToolTriggerNode(trigger) : node));

      const saved = workflowActionSave(deps, {
        id: current.id,
        name: name ?? current.name,
        isEnabled: isEnabled ?? current.isEnabled,
        instanceId: current.instanceId,
        nodes,
        edges: rebuilt?.edges ?? current.edges,
      });

      return `Saved "${saved.name}"${saved.isEnabled ? '' : ' (paused)'}.`;
    },
  });

  return [list, create, update];
}
