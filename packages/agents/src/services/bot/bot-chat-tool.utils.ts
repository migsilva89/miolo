import { defineExtension, defineTool, ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable';
import { match, P } from 'ts-pattern';
import { historyToolPage, historyToolPageParameters, historyToolSearch, historyToolSearchParameters } from '../../types/history-tool.types';
import { recallSearch } from '../recall/recall.utils';
import { BOT_CONVERSATIONS, BOT_ROOT_NAME } from './bot.constants';
import type * as BotTypes from '../../types/bot.types';
import type { Context } from '@earendil-works/chord/context';
import type { Message } from '@earendil-works/pi-ai';
import type * as PiDurableTypes from '@earendil-works/pi-durable';

export function botChatToolText(message: Message) {
  return match(message.content)
    .with(P.string, (text) => text)
    .otherwise((parts) => parts.flatMap((part) => part.type === 'text' ? [part.text] : []).join('\n'))
    .trim();
}

export function botChatToolPage(page: PiDurableTypes.Page<PiDurableTypes.EntryRecord, PiDurableTypes.Cursor>, query?: string) {
  const needle = query?.toLowerCase();

  const messages = page.items.flatMap((entry) => {
    const message = entry.model?.[0];

    if (message?.role !== 'user' && message?.role !== 'assistant') {
      return [];
    }

    const text = botChatToolText(message);

    if (!text || (needle && !text.toLowerCase().includes(needle))) {
      return [];
    }

    return [{ entryId: entry.id, role: message.role, text, createdAt: message.timestamp }];
  }).reverse();

  if (page.next) {
    return { messages, hasMore: true, cursor: page.next };
  }

  return { messages, hasMore: false };
}

export async function botChatToolEntries(
  session: Pick<PiDurableTypes.Session, 'commit'>,
  conversationId: PiDurableTypes.ConversationId,
  input: { limit?: number; cursor?: PiDurableTypes.Cursor; around?: number },
  context: Context,
) {
  if (input.around === undefined) {
    return session.commit((tx) => tx.scanEntries({ conversationId, order: 'descending' }, input.limit ?? 50, input.cursor), context);
  }

  // SAFETY: the entry id comes from a bot_search or bot_history result; pi brands it as a number.
  const around = input.around as PiDurableTypes.EntryId;
  const half = Math.ceil((input.limit ?? 10) / 2);
  // SAFETY: as above; the entry after `around` has a larger id.
  const next = (around + 1) as PiDurableTypes.EntryId;

  return session.commit(async (tx) => {
    const older = await tx.scanEntries({
      conversationId,
      maxEntryId: around,
      order: 'descending',
    }, half, undefined);

    const newer = await tx.scanEntries({
      conversationId,
      minEntryId: next,
      order: 'ascending',
    }, half, undefined);

    return { items: [...[...newer.items].reverse(), ...older.items] };
  }, context);
}

function botChatToolOutput(value: object) {
  return { output: [{ type: 'text' as const, text: JSON.stringify(value) }] };
}

async function botChatToolNames(api: PiDurableTypes.ToolExecutionApi, context: Context): Promise<Map<string, string>> {
  const names = await api.commit(async (tx) => {
    const doc = await tx.doc(BOT_CONVERSATIONS);

    return [
      ...Object.entries({ ...doc.closed }).map(([id, { name }]): [string, string] => [id, `${name} (closed tab)`]),
      ...Object.entries(doc.chats).map(([id, { name }]): [string, string] => [id, name]),
    ];
  }, context);

  return new Map(names);
}

export function botChatToolsExtension(target: Pick<BotTypes.BotTarget, 'dir'>) {
  const history = defineTool({
    name: 'bot_history',
    description: 'Read earlier messages, newest first: of this conversation, or of another one with conversationId. With around (an entryId from bot_search), read the messages around it. Use the returned cursor for older pages.',
    parameters: historyToolPageParameters,
    replay: 'safe',
    execute: async (params, api, context) => {
      const input = historyToolPage.parse(params);
      // SAFETY: the conversation id comes from this bot's own bot_search results; pi brands it as a number.
      const conversationId = (input.conversationId ?? api.conversationId) as PiDurableTypes.ConversationId;
      const page = await botChatToolEntries(api, conversationId, input, context);

      return botChatToolOutput(botChatToolPage(page));
    },
  });

  const search = defineTool({
    name: 'bot_search',
    description: 'Search every conversation you have had (chats, routine runs, talks with other bots) for words, in one call. Returns the best matches, each with the message before and after, its conversation and its entryId; read more with bot_history around. Search first; never page through a whole chat.',
    parameters: historyToolSearchParameters,
    replay: 'safe',
    execute: async (params, api, context) => {
      const input = historyToolSearch.parse(params);
      const hits = recallSearch(target.dir, input.query, input.conversation === 'this' ? api.conversationId : null, input.limit);

      if (!hits) {
        const page = await botChatToolEntries(api, api.conversationId, input, context);

        return botChatToolOutput({ note: 'The fast search is not available on this computer: this searched one page of this conversation only.', ...botChatToolPage(page, input.query) });
      }

      const names = await botChatToolNames(api, context);

      return botChatToolOutput({
        matches: hits.map((hit) => ({
          ...hit,
          conversation: names.get(String(hit.conversationId)) ?? (hit.conversationId === ROOT_CONVERSATION_ID ? BOT_ROOT_NAME : `Conversation ${hit.conversationId}`),
          isThis: hit.conversationId === api.conversationId,
          at: new Date(hit.at).toISOString(),
        })),
      });
    },
  });

  return defineExtension({ name: 'miolo.chat-tools', tools: [history, search] });
}
