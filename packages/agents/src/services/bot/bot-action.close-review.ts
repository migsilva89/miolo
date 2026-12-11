import { memoryRecapReview } from '../memory/memory-recap.utils';
import { botOpen, botTarget } from './bot.utils';
import type * as BotTypes from '../../types/bot.types';
import type { BotCloseReview } from '@miolo/contracts';

export async function botActionCloseReview(deps: BotTypes.BotServiceDeps, params: BotTypes.BotCloseReviewParams): Promise<BotCloseReview> {
  const target = botTarget(deps, params);

  const decided = target.memory && target.learns ? target.closeMemory : 'off';

  if (decided !== 'ask') {
    return { status: decided, reviewId: null, changes: [] };
  }

  const open = await botOpen(deps, params);

  return memoryRecapReview(deps, target, open);
}
