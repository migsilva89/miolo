import { Database } from 'bun:sqlite';
import { randomUUID } from 'node:crypto';
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { HELLO_DB, HELLO_LEGACY_FILE, HELLO_STEPS } from './hello.constants';
import { helloCursor, helloDraft, helloFacts, helloIssue, helloMachine, helloMail, helloTransaction } from './hello.schemas';
import { helloSeed } from './hello.seed';
import type * as HelloSchemas from './hello.schemas';
import type { z } from 'zod';

function helloMigrate(db: Database): boolean {
  const version = db.query<{ user_version: number }, []>('PRAGMA user_version').get()?.user_version ?? 0;

  if (version >= HELLO_STEPS.length) {
    return false;
  }

  for (const step of HELLO_STEPS.slice(version)) {
    db.run(step);
  }

  db.run(`PRAGMA user_version = ${HELLO_STEPS.length}`);

  return version === 0;
}

function helloFill(db: Database, store: z.infer<typeof HelloSchemas.helloStore>): void {
  const now = Date.now();

  for (const item of store.activity) {
    db.query('INSERT INTO activity (id, bot, text, at) VALUES (?, ?, ?, ?)').run(randomUUID(), item.bot, item.text, item.at);
  }

  for (const mail of store.mail.inbox) {
    db.query('INSERT INTO mails (id, sender, subject, preview, tag, received_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(mail.id, mail.from, mail.subject, mail.preview, mail.tag, mail.at, now);
  }

  for (const draft of store.mail.drafts) {
    db.query('INSERT INTO drafts (id, recipient, subject, body, answers, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(draft.id, draft.to, draft.subject, draft.body, draft.answers, now);
  }

  store.jira.issues.forEach((issue, position) => {
    db.query('INSERT INTO issues (key, title, status, who, points, blocked, position) VALUES (?, ?, ?, ?, ?, ?, ?)').run(issue.key, issue.title, issue.status, issue.who, issue.points, issue.blocked, position);
  });

  for (const category of store.money.categories) {
    db.query('INSERT INTO categories (name, spent_cents, budget_cents) VALUES (?, ?, ?)').run(category.name, Math.round(category.spent * 100), Math.round(category.budget * 100));
  }

  for (const item of store.money.transactions) {
    db.query('INSERT INTO transactions (id, merchant, amount_cents, category, at, source, flag) VALUES (?, ?, ?, ?, ?, ?, ?)').run(item.id, item.merchant, Math.round(item.amount * 100), item.category, item.at, item.from, item.flag);
  }

  store.servers.machines.forEach((machine, position) => {
    db.query('INSERT INTO machines (name, role, cpu, memory, disk, up, position) VALUES (?, ?, ?, ?, ?, ?, ?)').run(machine.name, machine.role, machine.cpu, machine.memory, machine.disk, machine.up, position);
  });

  const { issues: _issues, ...jira } = store.jira;
  const { categories: _categories, transactions: _transactions, ...money } = store.money;

  const facts = helloFacts.parse({
    jira,
    money,
    servers: { proposal: store.servers.proposal },
  });

  db.query('INSERT INTO facts (key, value) VALUES (?, ?)').run('tour', JSON.stringify(facts));
}

export function helloDb<Result>(dataDir: string, work: (db: Database) => Result): Result {
  const db = new Database(join(dataDir, HELLO_DB), { create: true, strict: true });

  try {
    db.run('PRAGMA journal_mode = WAL');
    db.run('PRAGMA busy_timeout = 5000');

    const isNew = db.transaction(() => {
      const isEmpty = helloMigrate(db);

      if (isEmpty) {
        helloFill(db, helloSeed(Date.now()));
      }

      return isEmpty;
    }).immediate();

    if (isNew) {
      rmSync(join(dataDir, HELLO_LEGACY_FILE), { force: true });
    }

    return work(db);
  } finally {
    db.close();
  }
}

export function helloFactsOf(db: Database): z.infer<typeof HelloSchemas.helloFacts> {
  return helloFacts.parse(JSON.parse(db.query<{ value: string }, [string]>('SELECT value FROM facts WHERE key = ?').get('tour')?.value ?? '{}'));
}

export function helloFactsSet(db: Database, change: (facts: z.infer<typeof HelloSchemas.helloFacts>) => void): void {
  const facts = helloFactsOf(db);

  change(facts);
  db.query('UPDATE facts SET value = ? WHERE key = ?').run(JSON.stringify(helloFacts.parse(facts)), 'tour');
}

export function helloDid(db: Database, bot: string, text: string): void {
  db.query('INSERT INTO activity (id, bot, text, at) VALUES (?, ?, ?, ?)').run(randomUUID(), bot, text, Date.now());
}

export function helloDrafts(db: Database): z.infer<typeof HelloSchemas.helloDraft>[] {
  return db.query('SELECT id, recipient AS "to", subject, body, answers FROM drafts ORDER BY created_at, id').all().map((row) => helloDraft.parse(row));
}

export function helloMails(db: Database, { tag, limit, cursor }: { tag?: string; limit: number; cursor?: string }): z.infer<typeof HelloSchemas.helloMailPage> {
  const [at, id] = cursor ? helloCursor.parse(JSON.parse(cursor)) : [null, null];

  const rows = db.query(`
    SELECT id, sender AS "from", subject, preview, tag, received_at AS at FROM mails
    WHERE ($tag IS NULL OR tag = $tag) AND ($at IS NULL OR received_at < $at OR (received_at = $at AND id < $id))
    ORDER BY received_at DESC, id DESC LIMIT $limit
  `).all({
    tag: tag ?? null,
    at,
    id,
    limit: limit + 1,
  }).map((row) => helloMail.parse(row));

  const items = rows.slice(0, limit);
  const last = items.at(-1);

  return { items, next: rows.length > limit && last ? JSON.stringify([last.at, last.id]) : null };
}

export function helloInboxCount(dataDir: string): number {
  return helloDb(dataDir, (db) => db.query<{ count: number }, []>('SELECT COUNT(*) AS count FROM mails').get()?.count ?? 0);
}

export function helloRead(dataDir: string): z.infer<typeof HelloSchemas.helloStore> {
  return helloDb(dataDir, (db) => {
    const facts = helloFactsOf(db);

    return {
      activity: db.query<{ bot: string; text: string; at: number }, []>('SELECT bot, text, at FROM activity ORDER BY at DESC, id DESC LIMIT 20').all(),
      mail: { inbox: helloMails(db, { limit: 200 }).items, drafts: helloDrafts(db) },
      jira: { ...facts.jira, issues: db.query('SELECT key, title, status, who, points, blocked FROM issues ORDER BY position').all().map((row) => helloIssue.parse(row)) },
      money: {
        ...facts.money,
        categories: db.query<{ name: string; spent: number; budget: number }, []>('SELECT name, spent_cents / 100.0 AS spent, budget_cents / 100.0 AS budget FROM categories ORDER BY rowid').all(),
        transactions: db.query('SELECT id, merchant, amount_cents / 100.0 AS amount, category, at, source AS "from", flag FROM transactions ORDER BY at DESC, id').all().map((row) => helloTransaction.parse(row)),
      },
      servers: { ...facts.servers, machines: db.query('SELECT name, role, cpu, memory, disk, up FROM machines ORDER BY position').all().map((row) => helloMachine.parse(row)) },
    };
  });
}

export function helloRestart(dataDir: string): void {
  helloDb(dataDir, (db) => db.transaction(() => {
    for (const table of ['activity', 'mails', 'drafts', 'issues', 'categories', 'transactions', 'machines', 'facts']) {
      db.run(`DELETE FROM ${table}`);
    }

    helloFill(db, helloSeed(Date.now()));
  })());
}
