import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context';
import { Database } from 'bun:sqlite';
import { join } from 'node:path';
import { match, P } from 'ts-pattern';
import { botChatDeleted } from '../../types/bot.types';
import { BOT_CHAT_DELETE } from '../bot/bot.constants';
import { memoryRedact } from '../memory/memory.utils';
import { modelNarration } from '../model/model.utils';
import { RECALL_BATCH, RECALL_CLOCK, RECALL_FILE, RECALL_LIMIT, RECALL_ROLES, RECALL_SIDE_MAX, RECALL_TEXT_MAX } from './recall.constants';
import type * as RecallTypes from '../../types/recall.types';
import type { Message } from '@earendil-works/pi-ai';
import type * as PiDurableTypes from '@earendil-works/pi-durable';

const recallOpened = new Map<string, RecallTypes.RecallIndex>();

const recallQueue = new Map<string, Promise<void>>();

function recallText(message: Message): string {
  return match(message.content)
    .with(P.string, (text) => text)
    .otherwise((blocks) => blocks.flatMap((block) => (block.type === 'text' ? [block.text] : [modelNarration(block) ?? ''])).filter(Boolean).join('\n'))
    .replace(RECALL_CLOCK, '')
    .trim();
}

function recallCut(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max).trimEnd()}…` : text;
}

function recallOf(dir: string): RecallTypes.RecallIndex {
  const opened = recallOpened.get(dir);

  if (opened) {
    return opened;
  }

  const index = { db: recallCreate(join(dir, RECALL_FILE)) };

  recallOpened.set(dir, index);

  return index;
}

function recallCreate(path: string): Database | null {
  try {
    const db = new Database(path, { create: true });

    db.run('PRAGMA journal_mode = DELETE');
    db.run('CREATE VIRTUAL TABLE IF NOT EXISTS messages USING fts5(text, conversation_id UNINDEXED, at UNINDEXED, role UNINDEXED, tokenize = \'unicode61 remove_diacritics 2\')');
    db.run('CREATE TABLE IF NOT EXISTS indexed (conversation_id INTEGER PRIMARY KEY, entry_id INTEGER NOT NULL, forgotten INTEGER NOT NULL DEFAULT 0)');

    return db;
  } catch {
    return null;
  }
}

export function recallClose(dir: string) {
  recallOpened.get(dir)?.db?.close();
  recallOpened.delete(dir);
}

function recallStore(db: Database, items: readonly PiDurableTypes.EntryRecord[], conversationId: number, secrets: string[], after: number) {
  const insert = db.prepare('INSERT OR IGNORE INTO messages (rowid, text, conversation_id, at, role) VALUES (?, ?, ?, ?, ?)');
  const remove = db.prepare('DELETE FROM messages WHERE rowid = ?');
  const mark = db.prepare('INSERT INTO indexed (conversation_id, entry_id) VALUES (?, ?) ON CONFLICT (conversation_id) DO UPDATE SET entry_id = excluded.entry_id');

  db.transaction(() => {
    items.forEach((entry) => {
      const deleted = entry.kind === BOT_CHAT_DELETE ? botChatDeleted.safeParse(entry.data) : null;
      const message = entry.model?.[0];
      const text = message && RECALL_ROLES.has(message.role) ? recallText(message) : '';

      (deleted?.success ? deleted.data.entryIds : []).forEach((id) => remove.run(id));

      if (message && text) {
        insert.run(entry.id, memoryRedact(text, secrets), conversationId, message.timestamp, message.role);
      }
    });

    mark.run(conversationId, items.at(-1)?.id ?? after);
  })();
}

async function recallIndexFrom(
  db: Database,
  scan: RecallTypes.RecallScan,
  conversationId: PiDurableTypes.ConversationId,
  secrets: string[],
  after: number,
): Promise<void> {
  // SAFETY: entry ids are pi's branded numbers; `after` is one this index stored from an earlier scan, or 0.
  const minEntryId = (after + 1) as PiDurableTypes.EntryId;

  const page = await scan({
    conversationId,
    minEntryId,
    order: 'ascending',
  }, RECALL_BATCH);

  if (page.items.length === 0) {
    return;
  }

  recallStore(db, page.items, conversationId, secrets, after);
  await recallIndexFrom(db, scan, conversationId, secrets, page.items.at(-1)?.id ?? after);
}

async function recallIndexOne(index: RecallTypes.RecallIndex, scan: RecallTypes.RecallScan, conversationId: PiDurableTypes.ConversationId, secrets: string[]) {
  const { db } = index;
  const read = 'SELECT entry_id, forgotten FROM indexed WHERE conversation_id = ?';
  const state = db?.query<{ entry_id: number; forgotten: number }, [number]>(read).get(conversationId);

  if (db && !state?.forgotten) {
    await recallIndexFrom(db, scan, conversationId, secrets, state?.entry_id ?? 0);
  }
}

export async function recallIndex(
  dir: string,
  scan: RecallTypes.RecallScan,
  conversationIds: PiDurableTypes.ConversationId[],
  secrets: () => Promise<string[]>,
): Promise<void> {
  const index = recallOf(dir);

  if (!index.db) {
    return;
  }

  const previous = recallQueue.get(dir) ?? Promise.resolve();

  const next = previous.then(async () => {
    const known = await secrets().catch(() => []);

    await conversationIds.reduce(async (done, conversationId) => {
      await done;
      await recallIndexOne(index, scan, conversationId, known).catch(() => undefined);
    }, Promise.resolve());
  });

  recallQueue.set(dir, next);

  await next;
}

export function recallScanOf(source: Pick<PiDurableTypes.Harness, 'commit'> | Pick<PiDurableTypes.Conversation, 'commit'>): RecallTypes.RecallScan {
  return async (query, limit) => source.commit(async (tx) => tx.scanEntries(query, limit, undefined), BACKGROUND_CONTEXT);
}

export async function recallCatchUp(dir: string, harness: PiDurableTypes.Harness, secrets: () => Promise<string[]>): Promise<void> {
  const page = await harness.commit(async (tx) => tx.scanConversations({ order: 'ascending' }, 1000, undefined), BACKGROUND_CONTEXT);

  await recallIndex(dir, recallScanOf(harness), page.items.map((record) => record.id), secrets);
}

function recallSide(db: Database, row: RecallTypes.RecallRow, order: 'before' | 'after') {
  const found = db.query<{ role: string; text: string }, [number, number]>(order === 'before'
    ? 'SELECT role, text FROM messages WHERE conversation_id = ? AND rowid < ? ORDER BY rowid DESC LIMIT 1'
    : 'SELECT role, text FROM messages WHERE conversation_id = ? AND rowid > ? ORDER BY rowid ASC LIMIT 1').get(row.conversationId, row.entryId);

  return found ? { role: found.role, text: recallCut(found.text, RECALL_SIDE_MAX) } : null;
}

function recallQuery(query: string): string {
  const words = query.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

  return [...new Set(words)].map((word) => (word.length >= 4 ? `"${word}"*` : `"${word}"`)).join(' OR ');
}

export function recallSearch(dir: string, query: string, conversationId: number | null, limit = RECALL_LIMIT): RecallTypes.RecallHit[] | null {
  const { db } = recallOf(dir);
  const matched = recallQuery(query);

  if (!db) {
    return null;
  }

  if (!matched) {
    return [];
  }

  const rows = db.query<{ entryId: number; conversationId: number; at: number; role: string; text: string }, [string, number | null, number | null, number]>(
    `SELECT rowid AS entryId, conversation_id AS conversationId, at, role, text FROM messages
     WHERE messages MATCH ? AND (? IS NULL OR conversation_id = ?) ORDER BY bm25(messages) LIMIT ?`,
  ).all(matched, conversationId, conversationId, Math.min(limit, RECALL_LIMIT));

  return rows.map((row) => ({ ...row, text: recallCut(row.text, RECALL_TEXT_MAX), before: recallSide(db, row, 'before'), after: recallSide(db, row, 'after') }));
}
