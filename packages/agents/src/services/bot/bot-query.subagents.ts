import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context';
import { LiveDoc } from '@earendil-works/pi-durable';
import { subagentAgents } from '../subagent/subagent.constants';
import { botOpen } from './bot.utils';
import type * as BotTypes from '../../types/bot.types';
import type { BotSubagent } from '@miolo/contracts';

export async function botQuerySubagents(deps: BotTypes.BotServiceDeps, params: BotTypes.BotTargetParams): Promise<BotSubagent[]> {
  const open = await botOpen(deps, params);
  const agents = (await open.harness.snapshot(subagentAgents, open.conversation.id, BACKGROUND_CONTEXT))?.agents ?? {};

  return Promise.all(Object.entries(agents).map(async ([name, { conversationId }]) => ({
    name,
    busy: (await open.harness.snapshot(LiveDoc, conversationId, BACKGROUND_CONTEXT))?.run !== undefined,
  })));
}
