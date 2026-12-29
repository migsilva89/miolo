import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context';
import { Errors } from '@miolo/errors';
import { memoryRecapClose, memoryRecapDrop, memoryRecapSecrets } from '../memory/memory-recap.utils';
import { memoryToolFlush } from '../memory/memory-tool.utils';
import { todoDocument } from '../todo/todo.constants';
import { botChatDrop } from './bot-chat.utils';
import { botConversationForget, botConversationFound } from './bot-conversation.utils';
import { botToolChatKey, botToolKey } from './bot-tool.utils';
import { botOpen, botTarget } from './bot.utils';
import type * as BotTypes from '../../types/bot.types';
import type * as PiDurableTypes from '@earendil-works/pi-durable';

export async function botActionDeleteConversation(
  deps: BotTypes.BotServiceDeps,
  { instanceId, botId, conversationId, memory }: BotTypes.BotDeleteConversationParams,
): Promise<void> {
  const base = { instanceId, botId };
  const target = botTarget(deps, base);
  const open = await botOpen(deps, base);
  const found = await botConversationFound(deps, base, open, conversationId);

  if (found.isRoot) {
    throw new Errors.VALIDATION_ERROR({ fields: { conversationId: { message: 'The main conversation cannot be deleted.' } } });
  }

  const chat = await open.chats.get(conversationId)?.catch(() => undefined);

  await chat?.conversation.abort(BACKGROUND_CONTEXT, { background: true });
  // SAFETY: the id is one of this bot's own conversations, found by botConversationFound just before.
  const closingId = found.id as PiDurableTypes.ConversationId;

  await open.harness.commit(async (tx) => {
    const from = await tx.doc(todoDocument, closingId);
    const main = await tx.doc(todoDocument, open.root.id);
    const now = Date.now();
    const moving = from.todos.filter((todo) => !todo.isDone);

    for (const todo of moving) {
      main.todos.push({
        ...todo,
        id: main.nextId,
        from: todo.from ?? found.name,
        updatedAt: now,
      });
      main.nextId += 1;
    }

    from.todos = from.todos.filter((todo) => todo.isDone);
  }, BACKGROUND_CONTEXT);

  await memoryToolFlush(target, found.id, true, 0, async () => memoryRecapSecrets(deps, target));

  const conversation = await open.harness.conversation(closingId, BACKGROUND_CONTEXT);

  if (conversation) {
    void memoryRecapClose(deps, target, { open: { conversation }, memory }).catch(() => undefined);
  }

  await botConversationForget(open, conversationId);
  await chat?.stop();
  open.chats.delete(conversationId);

  const key = botToolKey(base);
  const kept = (deps.questions.get(key) ?? []).filter((wait) => wait.conversationId !== conversationId);

  if (kept.length > 0) {
    deps.questions.set(key, kept);
  } else {
    deps.questions.delete(key);
  }

  if (deps.answered.get(key)?.conversationId === conversationId) {
    deps.answered.delete(key);
  }

  deps.busy.delete(botToolChatKey(base, conversationId));
  memoryRecapDrop(target, conversationId);
  botChatDrop(base, conversationId);
  deps.onBusy(target);
  deps.chatEvents.dispatchEvent(new Event(key));
}
