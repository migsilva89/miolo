import { modelDecide, routineScheduleNextRunAt } from '@miolo/agents';
import { makeEventService, makeWorkflowService } from '@miolo/core';
import type { ServiceWorkflowsParams } from './types/service.types';

export function serviceWorkflows({ dataDir, instances, bots, models, toolDeps }: ServiceWorkflowsParams) {
  const workflows = makeWorkflowService({
    dataDir,
    ask: async (params) => bots.actions.workflowAsk(params),
    newConversation: async (params) => (await bots.actions.newConversation(params)).id,
    botName: (target) => {
      const isThere = instances.queries.allBots().some((bot) => bot.instanceId === target.instanceId && bot.botId === target.botId);

      return isThere ? instances.queries.botSettings(target).name : null;
    },
    defaultModel: () => instances.queries.defaultModel(),
    decide: async (params) => modelDecide(models, params),
    nextRunAt: routineScheduleNextRunAt,
    spaceIds: () => instances.queries.ids(),
  });

  workflows.actions.start();

  const events = makeEventService({
    running: instances.queries.running,
    workflows: () => workflows.queries.list(),
    start: (workflowId, event) => workflows.actions.runEvent(workflowId, event),
  });

  toolDeps.later.workflowTools = (instanceId) => workflows.queries.tools({ instanceId, sources: () => events.queries.sources() });

  return { workflows, events };
}
