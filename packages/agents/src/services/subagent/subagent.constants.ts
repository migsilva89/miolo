import { defineDoc } from '@earendil-works/pi-durable';
import type { SubagentAgents, SubagentCall } from '../../types/subagent.types';

export const SUBAGENT = {
  extension: 'miolo.subagents',
  tool: 'bot_subagent',
  stop: 'bot_subagent_stop',
  anchor: 'miolo.subagent-anchor',
  reporter: 'miolo.subagent-reporter',
  agents: 'miolo.subagent-agents',
  call: 'miolo.subagent-call',
  report: 'miolo.subagent-report',
  request: 'miolo.subagent',
  reportRequest: 'miolo.subagent-report',
  maxBackgroundAgents: 8,
} as const;

export const subagentAgents = defineDoc<SubagentAgents>({
  kind: SUBAGENT.agents,
  version: 1,
  scope: 'conversation',
  history: 'latest',
  fork: 'initial',
  initial: () => ({ agents: {} }),
  checkpointWhen: () => false,
});

export const subagentCall = defineDoc<SubagentCall>({
  kind: SUBAGENT.call,
  version: 1,
  scope: 'task',
  initial: () => ({ text: null, name: null, conversationId: null }),
  checkpointWhen: () => false,
});
