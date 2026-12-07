import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context';
import { Errors } from '@miolo/errors';
import { collaborationTalkTask } from '../collaboration/collaboration.utils';
import { botTalkStoreSet } from './bot-talk-store.utils';
import { botOpen } from './bot.utils';
import type * as BotTypes from '../../types/bot.types';
import type * as PiDurableTypes from '@earendil-works/pi-durable';
import type { BotTalkStopInput } from '@miolo/contracts';

export async function botActionTalkStop(deps: BotTypes.BotServiceDeps, { deliveryId }: BotTalkStopInput): Promise<void> {
  const talk = deps.talks.get(deliveryId);

  if (!talk) {
    throw new Errors.NOT_FOUND({ resource: 'talk', resourceId: deliveryId });
  }

  if (talk.endedAt !== null) {
    return;
  }

  const sender = await botOpen(deps, talk.from);

  // SAFETY: the number comes from the talk's own id, which the delivery task made from its task id.
  await sender.harness.abortTask(collaborationTalkTask(deliveryId) as PiDurableTypes.TaskId, BACKGROUND_CONTEXT);

  const live = deps.talks.get(deliveryId);

  if (live?.endedAt === null) {
    botTalkStoreSet(deps, {
      ...live,
      state: 'failed',
      endedAt: Date.now(),
    });
  }
}
