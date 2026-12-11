import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context';
import { LiveDoc } from '@earendil-works/pi-durable';
import { Errors } from '@miolo/errors';
import { match } from 'ts-pattern';
import { memoryRecapClose } from '../memory/memory-recap.utils';
import { botActionSend } from './bot-action.send';
import { botActionStop } from './bot-action.stop';
import { botChat } from './bot-chat.utils';
import { BOT_COMPACT_DISMISSED } from './bot.constants';
import { botOpen } from './bot.utils';
import type * as BotTypes from '../../types/bot.types';

export async function botActionCommand(deps: BotTypes.BotServiceDeps, { command, note, memory, ...params }: BotTypes.BotCommandParams): Promise<void> {
  const open = await botOpen(deps, params);

  await match(command)
    .with('compact', async () => {
      await open.conversation.compact(note || undefined, BACKGROUND_CONTEXT);
    })
    .with('reset', async () => {
      const target = deps.find(params);

      if (target) {
        await memoryRecapClose(deps, target, { open, memory }).catch(() => undefined);
      }

      await open.harness.commit(async (tx) => {
        const failure = (await tx.doc(LiveDoc, open.conversation.id)).compactionFailure;

        if (failure) {
          (await tx.doc(BOT_COMPACT_DISMISSED, open.conversation.id)).taskId = String(failure.taskId);
        }
      }, BACKGROUND_CONTEXT);
      await open.conversation.reset(note || undefined, BACKGROUND_CONTEXT);
    })
    .with('retry', async () => {
      const watch = await open.conversation.watch(BACKGROUND_CONTEXT);

      await watch.stop();

      const last = botChat(watch.value, null).messages.filter((message) => message.role === 'user' && message.from === null).at(-1);
      const text = last?.parts.flatMap((part) => (part.type === 'text' ? [part.text] : [])).join('\n') ?? '';

      if (!text) {
        throw new Errors.VALIDATION_ERROR({ fields: { command: { message: 'There is no message of yours to run again.' } } });
      }

      await botActionSend(deps, {
        ...params,
        text,
        attachments: [],
      });
    })
    .with('cancel', async () => {
      await botActionStop(deps, params);
    })
    .exhaustive();
}
