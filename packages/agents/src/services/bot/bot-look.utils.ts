import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context';
import { botClockText } from './bot-clock.utils';
import { BOT_LOOK_ASK, BOT_LOOK_MESSAGE, BOT_LOOK_TOOL, BOT_LOOK_WRITES } from './bot.constants';
import type * as BotTypes from '../../types/bot.types';
import type * as PiDurableTypes from '@earendil-works/pi-durable';

function botLookLast(view: PiDurableTypes.ConversationView, isWanted: (name: string) => boolean): number {
  const found = [...view.entries].reverse().find((entry) => entry.kind === 'pi.assistant'
    && (entry.model ?? []).some((message) => message.role === 'assistant' && message.content.some((part) => part.type === 'toolCall' && isWanted(part.name))));

  return found?.id ?? 0;
}

export async function botLookAfterRun(
  target: BotTypes.BotTarget,
  conversation: PiDurableTypes.Conversation,
  view: PiDurableTypes.ConversationView,
): Promise<void> {
  if (target.buildsModules === 'off') {
    return;
  }

  const wrote = botLookLast(view, (name) => BOT_LOOK_WRITES.has(name));
  const looked = botLookLast(view, (name) => name === BOT_LOOK_TOOL);
  const asked = [...view.entries].reverse().find((entry) => entry.kind === BOT_LOOK_MESSAGE)?.id ?? 0;
  const last = view.entries.at(-1)?.model?.at(-1);
  const isDone = last?.role === 'assistant' && last.stopReason === 'stop';

  if (wrote === 0 || looked > wrote || asked > wrote || !isDone) {
    return;
  }

  await conversation.submit({
    type: 'input',
    content: botClockText(BOT_LOOK_ASK, Date.now()),
    whenBusy: 'followUp',
    entry: { kind: BOT_LOOK_MESSAGE, data: { from: 'Miolo', text: 'Look at the space and check it before handing it over.' } },
  }, BACKGROUND_CONTEXT);
}
