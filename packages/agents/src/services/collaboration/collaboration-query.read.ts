import { ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable';
import { botChatToolEntries, botChatToolPage, botChatToolText } from '../bot/bot-chat-tool.utils';
import { botToolKey } from '../bot/bot-tool.utils';
import { BOT_CONVERSATIONS, BOT_ROOT_NAME } from '../bot/bot.constants';
import { COLLABORATION, COLLABORATION_READ_OWNER_KINDS, collaborationThreads } from './collaboration.constants';
import { collaborationBot, collaborationThreadLabel, collaborationThreadNumber, collaborationThreadOwner } from './collaboration.utils';
import type { CollaborationDeps, CollaborationReadCall } from '../../types/collaboration.types';
import type * as PiDurableTypes from '@earendil-works/pi-durable';

export async function collaborationQueryRead(deps: CollaborationDeps, { input, api, context }: CollaborationReadCall) {
  const senderId = botToolKey(deps.target);
  const number = collaborationThreadNumber(input.thread);

  if (number === null) {
    return collaborationReadRefusal(`"${input.thread}" is not a thread id; it looks like t-845 or Finance/t-845.`);
  }

  if (input.botId === senderId) {
    return collaborationReadRefusal('These are your own conversations; read them with bot_history.');
  }

  if (!deps.bots.all().some((bot) => botToolKey(bot) === input.botId)) {
    return collaborationReadRefusal(`No bot ${input.botId}; use bot_list for the IDs.`);
  }

  const recipient = collaborationBot(deps.bots, input.botId);
  const name = recipient.target.name;
  const namesakes = deps.bots.all().filter((bot) => deps.bots.find(bot)?.name.toLowerCase() === name.toLowerCase());

  if (namesakes.length > 1) {
    return collaborationReadRefusal(`More than one bot is called ${name}, so ${name}/t-${number} is ambiguous; ask the owner to rename one of them.`);
  }

  const owner = collaborationThreadOwner(input.thread);

  if (owner !== null && owner.toLowerCase() !== name.toLowerCase()) {
    return collaborationReadRefusal(`${input.thread} is a conversation of ${owner}, not of ${name}.`);
  }

  const label = collaborationThreadLabel(name, number);
  const harness = await deps.harness(recipient.params);
  const threads = (await harness.snapshot(collaborationThreads, context))?.threads ?? {};
  const thread = new Map(Object.entries(threads)).get(String(number));

  if (thread?.senderId !== senderId && !(await collaborationOwnerNamed())) {
    return collaborationReadRefusal(`Ask the owner to name this conversation (${label}) in the chat first; you may read another bot's conversation only when the owner names it here, or one of your own threads with it.`);
  }

  const conversations = await harness.snapshot(BOT_CONVERSATIONS, context);
  const chats = new Map(Object.entries({ ...conversations?.closed, ...conversations?.chats }));
  const isRoot = number === ROOT_CONVERSATION_ID || number === Number((await harness.root(context)).id);
  const title = thread?.name ?? chats.get(String(number))?.name ?? (isRoot ? BOT_ROOT_NAME : null);

  if (title === null) {
    return collaborationReadRefusal(`${name} has no conversation t-${number}; ask the owner for the id.`);
  }

  // SAFETY: the id is the recipient's main conversation, one of its chats or one of its threads, checked just above.
  const page = await botChatToolEntries(harness, number as PiDurableTypes.ConversationId, input, context);

  const shown = JSON.stringify({
    bot: name,
    thread: label,
    name: title,
    ...botChatToolPage(page),
  });

  return { output: [{ type: 'text' as const, text: `[thread ${label} · ${title}]\n\n${shown}` }] };

  function collaborationReadRefusal(text: string) {
    return { output: [{ type: 'text' as const, text }], isError: true };
  }

  function collaborationReadNames(text: string): boolean {
    const lower = text.toLowerCase();
    const wanted = label.toLowerCase();

    for (let at = lower.indexOf(wanted); at !== -1; at = lower.indexOf(wanted, at + 1)) {
      const before = at === 0 ? '' : lower.charAt(at - 1);

      if (!/[\p{L}\p{N}]/u.test(before) && !/\d/u.test(lower.charAt(at + wanted.length))) {
        return true;
      }
    }

    return false;
  }

  async function collaborationOwnerNamed(cursor?: PiDurableTypes.Cursor, seen = 0): Promise<boolean> {
    const found = await api.commit((tx) => tx.scanEntries({ conversationId: api.conversationId, order: 'descending' }, COLLABORATION.readScan, cursor), context);

    const isNamed = found.items.some((entry) => COLLABORATION_READ_OWNER_KINDS.has(entry.kind)
      && (entry.model ?? []).some((message) => message.role === 'user' && collaborationReadNames(botChatToolText(message))));

    const read = seen + found.items.length;

    return isNamed || (found.next && read < COLLABORATION.readScanMax ? collaborationOwnerNamed(found.next, read) : false);
  }
}
