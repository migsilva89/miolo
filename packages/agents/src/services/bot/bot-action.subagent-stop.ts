import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context';
import { Errors } from '@miolo/errors';
import { subagentAgents } from '../subagent/subagent.constants';
import { botOpen } from './bot.utils';
import type * as BotTypes from '../../types/bot.types';

export async function botActionSubagentStop(deps: BotTypes.BotServiceDeps, { name, ...params }: BotTypes.BotSubagentParams): Promise<void> {
  const open = await botOpen(deps, params);
  const agent = (await open.harness.snapshot(subagentAgents, open.conversation.id, BACKGROUND_CONTEXT))?.agents[name];
  const child = agent ? await open.harness.conversation(agent.conversationId, BACKGROUND_CONTEXT) : undefined;

  if (!child) {
    throw new Errors.NOT_FOUND({ resource: 'subagent', resourceId: name });
  }

  await child.abort(BACKGROUND_CONTEXT);
}
