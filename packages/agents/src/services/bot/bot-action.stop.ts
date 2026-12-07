import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context';
import { botOpen } from './bot.utils';
import type * as BotTypes from '../../types/bot.types';

export async function botActionStop(deps: BotTypes.BotServiceDeps, params: BotTypes.BotTargetParams): Promise<void> {
  const { conversation } = await botOpen(deps, params);

  await conversation.abort(BACKGROUND_CONTEXT);
}
