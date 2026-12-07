import { Errors } from '@miolo/errors';
import { setTimeout as sleep } from 'node:timers/promises';
import { botToolKey } from '../bot/bot-tool.utils';
import type * as BotTypes from '../../types/bot.types';
import type { OutsideWaitInput, OutsideWaitResult } from '@miolo/contracts';

export async function outsideQueryWait(deps: BotTypes.BotServiceDeps, { deliveryId, seconds }: OutsideWaitInput): Promise<OutsideWaitResult> {
  const delivery = deps.outside.get(deliveryId);

  if (!delivery) {
    throw new Errors.NOT_FOUND({ resource: 'delivery', resourceId: deliveryId });
  }

  const stop = new AbortController();

  const settled = await Promise.race([
    delivery.result,
    sleep(seconds * 1000, null, { signal: stop.signal }).catch(() => null),
  ]);

  stop.abort();

  if (settled) {
    return settled;
  }

  const isAsking = deps.questions.get(botToolKey(delivery.target))?.some((wait) => wait.conversationId === delivery.conversationId) ?? false;

  return { status: isAsking ? 'waiting' : 'working', text: isAsking ? 'The bot is waiting for the owner to answer in Miolo.' : null };
}
