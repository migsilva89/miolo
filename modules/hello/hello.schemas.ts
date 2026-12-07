import { z } from 'zod';

const helloActivity = z.object({
  bot: z.string(),
  text: z.string(),
  at: z.number(),
});

export const helloMail = z.object({
  id: z.string(),
  from: z.string(),
  subject: z.string(),
  preview: z.string(),
  at: z.number(),
  tag: z.enum(['reply', 'answered', 'travel', 'receipt', 'archived', 'fyi']),
});

export const helloDraft = z.object({
  id: z.string(),
  to: z.string(),
  subject: z.string(),
  body: z.string(),
  answers: z.string().nullable(),
});

export const helloIssue = z.object({
  key: z.string(),
  title: z.string(),
  status: z.enum(['todo', 'doing', 'review', 'done']),
  who: z.string(),
  points: z.number(),
  blocked: z.string().nullable(),
});

const helloCategory = z.object({
  name: z.string(),
  spent: z.number(),
  budget: z.number(),
});

export const helloTransaction = z.object({
  id: z.string(),
  merchant: z.string(),
  amount: z.number(),
  category: z.string(),
  at: z.number(),
  from: z.string().nullable(),
  flag: z.string().nullable(),
});

export const helloMachine = z.object({
  name: z.string(),
  role: z.string(),
  cpu: z.number(),
  memory: z.number(),
  disk: z.number(),
  up: z.string(),
});

export const helloStore = z.object({
  activity: z.array(helloActivity),
  mail: z.object({ inbox: z.array(helloMail), drafts: z.array(helloDraft) }),
  jira: z.object({
    project: z.string(),
    sprint: z.string(),
    daysLeft: z.number(),
    issues: z.array(helloIssue),
    standup: z.string(),
    proposal: z.object({ key: z.string(), text: z.string() }).nullable(),
  }),
  money: z.object({
    month: z.string(),
    budget: z.number(),
    categories: z.array(helloCategory),
    transactions: z.array(helloTransaction),
    proposal: z.object({ text: z.string() }).nullable(),
  }),
  servers: z.object({
    machines: z.array(helloMachine),
    proposal: z.object({ name: z.string(), text: z.string() }).nullable(),
  }),
});

export const helloFacts = z.object({
  jira: helloStore.shape.jira.omit({ issues: true }),
  money: helloStore.shape.money.omit({ categories: true, transactions: true }),
  servers: helloStore.shape.servers.omit({ machines: true }),
});

export const helloCursor = z.tuple([z.number(), z.string()]);

export const helloMailPage = z.object({ items: z.array(helloMail), next: z.string().nullable() });

export const helloData = helloStore.extend({
  mail: z.object({ drafts: z.array(helloDraft), inboxCount: z.number() }),
  hidden: z.array(z.string()),
});

export const helloWaitingSource = helloStore.pick({
  jira: true,
  money: true,
  servers: true,
}).extend({
  mail: z.object({ drafts: z.array(helloDraft) }),
});

export const helloWaitingItem = z.object({
  example: z.string(),
  bot: z.string(),
  text: z.string(),
});

export const helloWaitingResult = z.object({ items: z.array(helloWaitingItem) });

export const helloSampleState = z.enum(['full', 'loading', 'empty', 'error']);
