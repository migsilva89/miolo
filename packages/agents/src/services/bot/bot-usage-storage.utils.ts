import { Database } from 'bun:sqlite';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { botUsageConversation, botUsageEntry, botUsageLabel, botUsageModel, botUsageSubmission, botUsageTask, botUsageToolInput } from '../../types/bot-usage.types';
import { botChatDeleted } from '../../types/bot.types';
import { ROUTINE } from '../routine/routine.constants';
import { BOT_CHAT_DELETE, BOT_STORE, BOT_USAGE_STORAGE_PAGE, BOT_WORKFLOW_MESSAGE } from './bot.constants';
import type { BotUsageEntry, BotUsageRecordedCall } from '../../types/bot-usage.types';
import type { ZodType } from 'zod';

export function botUsageStorageGroup<T, K>(rows: Iterable<T>, keyOf: (row: T) => K): Map<K, T[]> {
  const groups = new Map<K, T[]>();

  for (const row of rows) {
    const key = keyOf(row);
    const group = groups.get(key);

    if (group) {
      group.push(row);
    } else {
      groups.set(key, [row]);
    }
  }

  return groups;
}

function botUsageStorageOrigin(entry: BotUsageEntry | undefined): Pick<BotUsageRecordedCall, 'source' | 'label'> {
  let source: BotUsageRecordedCall['source'] = 'chat';

  if (entry?.kind === ROUTINE.message) {
    source = 'routine';
  } else if (entry?.kind === BOT_WORKFLOW_MESSAGE) {
    source = 'workflow';
  }

  const display = source === 'chat' ? undefined : botUsageLabel.safeParse(entry?.data);
  const label = display?.success ? /^the (?:routine|workflow) "(.+)"$/u.exec(display.data.from)?.[1] : undefined;

  return { source, label: label?.slice(0, 100) ?? null };
}

function botUsageStorageRecords<T>(db: Database, table: 'entries' | 'conversations' | 'submissions' | 'tasks', schema: ZodType<T>): T[] {
  const query = db.query<{ id: number; record: string }, [number, number]>(`SELECT id, record FROM ${table} WHERE id > ? ORDER BY id LIMIT ?`);
  const result: T[] = [];
  let after = -1;

  for (;;) {
    const rows = query.all(after, BOT_USAGE_STORAGE_PAGE);

    for (const row of rows) {
      const parsed = schema.safeParse(JSON.parse(row.record));

      if (parsed.success) {
        result.push(parsed.data);
      }
    }

    if (rows.length < BOT_USAGE_STORAGE_PAGE) {
      return result;
    }
    after = rows.at(-1)?.id ?? after;
  }
}

export function botUsageStorageRead(dir: string, from: number): BotUsageRecordedCall[] {
  const path = join(dir, BOT_STORE);

  if (!existsSync(path)) {
    return [];
  }

  const db = new Database(path, { readonly: true });

  try {
    return db.transaction(() => {
      const entries = botUsageStorageRecords(db, 'entries', botUsageEntry);
      const conversations = new Map(botUsageStorageRecords(db, 'conversations', botUsageConversation).map((row) => [row.id, row]));
      const submissions = botUsageStorageGroup(botUsageStorageRecords(db, 'submissions', botUsageSubmission), (row) => row.conversationId);
      const byId = new Map(entries.map((entry) => [entry.id, entry]));
      const hasChildren = [...conversations.values()].some((row) => row.owner !== undefined);
      const tasks = new Map((hasChildren ? botUsageStorageRecords(db, 'tasks', botUsageTask) : []).map((row) => [row.id, row]));

      const botUsageStorageSubmissionOf = (entry: BotUsageEntry) => {
        const input = submissions.get(entry.conversationId) ?? [];
        const exact = input.find((row) => row.answer === entry.id);

        if (exact) {
          return exact;
        }

        const matches = input.filter((row) => row.entry < entry.id && row.answer !== undefined && entry.id < row.answer);
        const first = matches[0];

        return matches.length === 1 && !input.some((row) => row.entry > first.entry && row.entry < entry.id) ? first : undefined;
      };

      const botUsageStorageParentCallOf = (taskId: number) => {
        const seen = new Set<number>();
        let task = tasks.get(taskId);

        while (task && !seen.has(task.id)) {
          seen.add(task.id);

          if (task.kind === 'pi.tool') {
            const input = botUsageToolInput.safeParse(task.input);

            return input.success ? byId.get(input.data.assistant) : undefined;
          }

          task = task.owner === undefined ? undefined : tasks.get(task.owner);
        }

        return undefined;
      };

      const removed = new Set(entries.flatMap((entry) => entry.kind === BOT_CHAT_DELETE ? botChatDeleted.parse(entry.data).entryIds : []));

      return entries.flatMap((entry) => {
        if (removed.has(entry.id) || !entry.model?.length) {
          return [];
        }

        const messages = entry.model.flatMap((raw) => {
          const message = botUsageModel.safeParse(raw);

          if (!message.success || message.data.timestamp < from) {
            return [];
          }

          const { usage } = message.data;

          return usage.totalTokens > 0 || (usage.cost?.total ?? 0) > 0 ? [message.data] : [];
        });

        if (!messages.length) {
          return [];
        }

        const owner = conversations.get(entry.conversationId)?.owner;
        const caller = owner ? botUsageStorageParentCallOf(owner.taskId) : undefined;
        const runEntry = caller ?? entry;
        const parent = botUsageStorageSubmissionOf(runEntry);
        let origin: Pick<BotUsageRecordedCall, 'source' | 'label'> = { source: 'other', label: null };

        if (parent) {
          origin = botUsageStorageOrigin(byId.get(parent.entry));
        } else if (owner) {
          origin = { source: 'subagent', label: null };
        }

        return messages.map(({ timestamp, provider, model, usage }) => ({
          ...origin,
          runId: `${runEntry.conversationId}:${parent?.entry ?? entry.id}`,
          at: timestamp,
          provider,
          model,
          usage: {
            calls: 1,
            tokens: usage.totalTokens,
            input: usage.input,
            output: usage.output,
            cacheRead: usage.cacheRead,
            cacheWrite: usage.cacheWrite,
            cost: usage.cost?.total ?? 0,
            priced: Number(usage.cost !== undefined && usage.cost.total > 0),
          },
        }));
      });
    })();
  } finally {
    db.close();
  }
}
