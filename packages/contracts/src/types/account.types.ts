import { z } from 'zod';

export const ACCOUNT_WAYS = ['oauth', 'app-password', 'mcp'] as const;

export const accountWay = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('oauth'), scopes: z.array(z.string()) }),
  z.object({
    kind: z.literal('app-password'),
    label: z.string(),
    help: z.string(),
    hint: z.string(),
    scopes: z.array(z.string()),
  }),
  z.object({
    kind: z.literal('mcp'),
    url: z.string(),
    about: z.string(),
  }),
]);

export const accountConnector = z.object({
  id: z.string(),
  name: z.string(),
  icon: z.string(),
  ways: z.array(accountWay),
});

export const accountConnectorList = z.array(accountConnector);

export const accountSummary = z.object({
  id: z.string(),
  connector: z.string(),
  connectorName: z.string(),
  way: z.enum(['oauth', 'app-password']),
  account: z.string(),
  scopes: z.array(z.string()),
  state: z.enum(['ok', 'needs-you']),
  reason: z.string().nullable(),
});

export const accountList = z.array(accountSummary);

export const accountStartInput = z.object({
  connector: z.string(),
  scopes: z.array(z.string()).max(20),
  hint: z.string().max(320).optional(),
});

export const accountSession = z.object({
  id: z.string(),
  url: z.string(),
  status: z.enum(['pending', 'done', 'failed', 'cancelled']),
  reason: z.string().nullable(),
  accountId: z.string().nullable(),
});

export const accountSessionTarget = z.object({ id: z.string() });

export const accountPasswordInput = z.object({
  connector: z.string(),
  account: z.string().trim().min(3).max(320),
  secret: z.string().min(1).max(512),
});

export const accountPasswordResult = z.object({
  accountId: z.string().nullable(),
  problem: z.string().nullable(),
});

export const accountTarget = z.object({ id: z.string() });

export const accountChangeResult = z.void();

export const accountQuestion = z.object({
  connector: z.string(),
  scopes: z.array(z.string()),
});

export type AccountWay = z.infer<typeof accountWay>;

export type AccountConnector = z.infer<typeof accountConnector>;

export type AccountSummary = z.infer<typeof accountSummary>;

export type AccountStartInput = z.infer<typeof accountStartInput>;

export type AccountSession = z.infer<typeof accountSession>;

export type AccountPasswordInput = z.infer<typeof accountPasswordInput>;

export type AccountPasswordResult = z.infer<typeof accountPasswordResult>;
