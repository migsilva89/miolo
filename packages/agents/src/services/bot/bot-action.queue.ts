import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context';
import { InboxDoc } from '@earendil-works/pi-durable';
import { Errors } from '@miolo/errors';
import { botQueueInterrupt } from './bot-queue.utils';
import { botOpen } from './bot.utils';
import type * as BotTypes from '../../types/bot.types';

export async function botActionQueue(deps: BotTypes.BotServiceDeps, { submissionId, action, ...params }: BotTypes.BotQueueParams): Promise<void> {
  const open = await botOpen(deps, params);
  const inbox = await open.harness.snapshot(InboxDoc, open.conversation.id, BACKGROUND_CONTEXT);
  const inputs = (inbox?.items ?? []).flatMap((item) => (item.mode === 'write' ? [] : [item]));
  const chosen = inputs.find((item) => Number(item.id) === submissionId);

  if (!chosen) {
    throw new Errors.NOT_FOUND({ resource: 'submission', resourceId: submissionId });
  }

  const withdrawn = action === 'now' ? inputs : [chosen];

  await Promise.all(withdrawn.map(async (item) => (await open.harness.submission(item.id, BACKGROUND_CONTEXT))?.abort(BACKGROUND_CONTEXT)));

  if (action === 'remove') {
    return;
  }

  await botQueueInterrupt(open);

  await [chosen, ...inputs.filter((other) => other.id !== chosen.id)].reduce(async (before, item) => {
    await before;
    await open.conversation.submit({
      type: 'input',
      content: item.content,
      whenBusy: item.mode,
      entry: item.entry,
    }, BACKGROUND_CONTEXT);
  }, Promise.resolve());
}
