import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context';
import { botChatFrame } from './bot-chat.utils';
import { botOpen } from './bot.utils';
import type * as BotTypes from '../../types/bot.types';
import type { BotChat } from '@miolo/contracts';

export async function botQueryHistory(deps: BotTypes.BotServiceDeps, params: BotTypes.BotTargetParams): Promise<BotChat> {
  const open = await botOpen(deps, params);
  const watch = await open.conversation.watch(BACKGROUND_CONTEXT);

  await watch.stop();

  return botChatFrame(deps, params, open, watch.value);
}
