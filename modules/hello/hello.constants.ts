import type { ModuleBot } from '@miolo/module-kit';

export const HELLO_EXAMPLES = [
  { value: 'mail', label: 'Mail' },
  { value: 'jira', label: 'Jira' },
  { value: 'money', label: 'Finances' },
  { value: 'servers', label: 'Servers' },
] as const;

export const HELLO_GUIDE = {
  name: 'Guide',
  face: { body: 'circle', color: 'blue' },
  about: 'Shows you around every example in this space',
} as const satisfies { name: string; face: ModuleBot['face']; about: string };

export const HELLO_ROUTINES = {
  mail: { name: 'Mail round', about: 'Sorts your mail and drafts replies', every: 'every 15 minutes' },
  standup: { name: 'Standup', about: 'Writes the standup and keeps the sprint tidy', every: 'weekdays at 9:00' },
  budget: { name: 'Budget check', about: 'Reads receipts and flags odd charges', every: 'Sundays at 18:00' },
  servers: { name: 'Server watch', about: 'Watches your machines and proposes fixes', every: 'every 5 minutes' },
} as const satisfies Record<string, { name: string; about: string; every: string }>;

export const HELLO_EVENT_MINUTES = 2;

export const HELLO_EVENT_MAILS = [
  { from: 'Marta Reis', subject: 'Contract renewal', body: 'Hi! Can we move our call to Friday at 10:00? I still need to read the new terms.' },
  { from: 'Northwind Air', subject: 'Your flight changed', body: 'Flight NW 482 to Berlin on 12 Dec now leaves at 08:15 instead of 07:40. Seat 14A is kept.' },
  { from: 'Rui Matos', subject: 'Dinner on Saturday?', body: 'We are going to that new place by the river on Saturday at 20:00. Are you in?' },
] as const;

export const HELLO_DB = 'hello.sqlite';

export const HELLO_LEGACY_FILE = 'hello.json';

export const HELLO_MAIL_PAGE = 20;

export const HELLO_STEPS = [
  `CREATE TABLE IF NOT EXISTS activity (id TEXT PRIMARY KEY NOT NULL, bot TEXT NOT NULL, text TEXT NOT NULL, at INTEGER NOT NULL);
   CREATE INDEX IF NOT EXISTS activity_at ON activity (at DESC, id DESC);
   CREATE TABLE IF NOT EXISTS mails (id TEXT PRIMARY KEY NOT NULL, sender TEXT NOT NULL, subject TEXT NOT NULL, preview TEXT NOT NULL, tag TEXT NOT NULL, received_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
   CREATE INDEX IF NOT EXISTS mails_received ON mails (received_at DESC, id DESC);
   CREATE INDEX IF NOT EXISTS mails_tag_received ON mails (tag, received_at DESC, id DESC);
   CREATE TABLE IF NOT EXISTS drafts (id TEXT PRIMARY KEY NOT NULL, recipient TEXT NOT NULL, subject TEXT NOT NULL, body TEXT NOT NULL, answers TEXT, created_at INTEGER NOT NULL);
   CREATE TABLE IF NOT EXISTS issues (key TEXT PRIMARY KEY NOT NULL, title TEXT NOT NULL, status TEXT NOT NULL, who TEXT NOT NULL, points INTEGER NOT NULL, blocked TEXT, position INTEGER NOT NULL);
   CREATE TABLE IF NOT EXISTS categories (name TEXT PRIMARY KEY NOT NULL, spent_cents INTEGER NOT NULL, budget_cents INTEGER NOT NULL);
   CREATE TABLE IF NOT EXISTS transactions (id TEXT PRIMARY KEY NOT NULL, merchant TEXT NOT NULL, amount_cents INTEGER NOT NULL, category TEXT NOT NULL, at INTEGER NOT NULL, source TEXT, flag TEXT);
   CREATE INDEX IF NOT EXISTS transactions_at ON transactions (at DESC, id);
   CREATE TABLE IF NOT EXISTS machines (name TEXT PRIMARY KEY NOT NULL, role TEXT NOT NULL, cpu INTEGER NOT NULL, memory INTEGER NOT NULL, disk INTEGER NOT NULL, up TEXT NOT NULL, position INTEGER NOT NULL);
   CREATE TABLE IF NOT EXISTS facts (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);`,
];
