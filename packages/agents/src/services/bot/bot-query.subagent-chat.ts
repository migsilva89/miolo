import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context';
import { Errors } from '@miolo/errors';
import { subagentAgents } from '../subagent/subagent.constants';
import { botChat } from './bot-chat.utils';
import { BOT_CHAT_WHOLE } from './bot.constants';
import { botOpen } from './bot.utils';
import type * as BotTypes from '../../types/bot.types';
import type { BotChat } from '@miolo/contracts';

export async function botQuerySubagentChat(deps: BotTypes.BotServiceDeps, { name, ...params }: BotTypes.BotSubagentParams): Promise<BotChat> {
  const open = await botOpen(deps, params);
  const agent = (await open.harness.snapshot(subagentAgents, open.conversation.id, BACKGROUND_CONTEXT))?.agents[name];
  const child = agent ? await open.harness.conversation(agent.conversationId, BACKGROUND_CONTEXT) : undefined;

  if (!child) {
    throw new Errors.NOT_FOUND({ resource: 'subagent', resourceId: name });
  }

  const watch = await child.watch(BACKGROUND_CONTEXT, BOT_CHAT_WHOLE);

  await watch.stop();

  return botChat(watch.value, null);
}
