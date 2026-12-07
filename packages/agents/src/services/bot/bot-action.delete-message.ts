import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context';
import { Errors } from '@miolo/errors';
import { memoryRecapSecrets } from '../memory/memory-recap.utils';
import { recallIndex, recallScanOf } from '../recall/recall.utils';
import { botChatFrame } from './bot-chat.utils';
import { botToolChatKey, botToolKey } from './bot-tool.utils';
import { BOT_CHAT_DELETE } from './bot.constants';
import { botOpen, botTarget } from './bot.utils';
import type * as BotTypes from '../../types/bot.types';
import type { EntryId } from '@earendil-works/pi-durable';
import type { BotDeleteMessageInput } from '@miolo/contracts';

export async function botActionDeleteMessage(deps: BotTypes.BotServiceDeps, { entryId, ...params }: BotDeleteMessageInput): Promise<void> {
  if (deps.busy.has(botToolChatKey(params))) {
    throw new Errors.VALIDATION_ERROR({ fields: { entryId: { message: 'The bot is working. Delete the message when it has finished.' } } });
  }

  const open = await botOpen(deps, params);
  const watch = await open.conversation.watch(BACKGROUND_CONTEXT);
  const chat = await botChatFrame(deps, params, open, watch.value);

  await watch.stop();

  const at = chat.messages.findIndex((message) => message.entryId === entryId);
  const message = chat.messages.at(at);

  if (at < 0 || !message) {
    throw new Errors.NOT_FOUND({ resource: 'message', resourceId: entryId });
  }

  const next = chat.messages.at(at + 1);

  // SAFETY: the range comes from entry ids the chat itself returned; EntryId is pi's branded number.
  const page = await open.conversation.commit(async (tx) => tx.scanEntries({
    conversationId: open.conversation.id,
    minEntryId: Number(message.id) as EntryId,
    maxEntryId: (next ? Number(next.id) - 1 : Number.MAX_SAFE_INTEGER) as EntryId,
    order: 'ascending',
  }, 500, undefined), BACKGROUND_CONTEXT);

  const targets = page.items.filter((entry) => (entry.model ?? []).length > 0).map((entry) => entry.id);

  await open.conversation.submit({ type: 'write', entry: { kind: BOT_CHAT_DELETE, data: { entryIds: targets } } }, BACKGROUND_CONTEXT);
  await open.conversation.submit({
    type: 'write',
    entry: {
      kind: `${BOT_CHAT_DELETE}-context`,
      data: { entryIds: targets },
      edits: targets.map((target) => ({ target, action: 'omit' as const })),
    },
  }, BACKGROUND_CONTEXT);

  const target = botTarget(deps, params);

  await recallIndex(target.dir, recallScanOf(open.conversation), [open.conversation.id], async () => memoryRecapSecrets(deps, target));
  deps.chatEvents.dispatchEvent(new Event(botToolKey(params)));
}
