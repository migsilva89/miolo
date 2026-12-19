import { z } from 'zod';
import { botSummary } from './bot.types';

export const cardLevel = z.enum(['broken', 'needs-you', 'busy', 'calm']);

export const cardState = z.object({
  level: cardLevel,
  reason: z.string(),
});

export const cardRefresh = z.object({
  minutes: z.number(),
  at: z.number().nullable(),
  isRunning: z.boolean(),
});

export const cardFrame = z.object({
  instanceId: z.string(),
  label: z.string().nullable().default(null),
  state: cardState,
  bots: z.array(botSummary),
  refresh: cardRefresh.nullable().default(null),
  dataAt: z.number().nullable().default(null),
  changedAt: z.number().nullable().default(null),
});

export const cardData = z.json();

const cardChangeMatch = z.record(z.string(), z.json());

export const cardChange = z.discriminatedUnion('op', [
  z.object({
    op: z.literal('remove'),
    list: z.string().min(1),
    match: cardChangeMatch,
  }),
  z.object({
    op: z.literal('put'),
    list: z.string().min(1),
    match: cardChangeMatch,
    item: z.record(z.string(), z.json()),
  }),
  z.object({
    op: z.literal('set'),
    path: z.string().min(1),
    value: z.json(),
  }),
]);

export const cardChanges = z.array(cardChange);

export const cardDataRead = z.object({
  data: cardData,
  at: z.number(),
});

export const cardRunInput = z.object({
  instanceId: z.string(),
  tool: z.string().max(200),
  input: z.record(z.string(), z.json()).default({}),
  isAllowed: z.boolean().default(false),
});

export const cardRunResult = z.discriminatedUnion('status', [
  z.object({ status: z.literal('ask'), question: z.string() }),
  z.object({
    status: z.literal('done'),
    text: z.string(),
    data: z.json().optional(),
    at: z.number(),
  }),
  z.object({
    status: z.literal('late'),
    text: z.string(),
    at: z.number(),
  }),
  z.object({ status: z.literal('running') }),
  z.object({ status: z.literal('failed'), reason: z.string() }),
]);

export type CardData = z.infer<typeof cardData>;

export type CardChange = z.infer<typeof cardChange>;

export type CardDataRead = z.infer<typeof cardDataRead>;

export type CardRunInput = z.infer<typeof cardRunInput>;

export type CardRunResult = z.infer<typeof cardRunResult>;

export type CardLevel = z.infer<typeof cardLevel>;

export type CardState = z.infer<typeof cardState>;

export type CardFrame = z.infer<typeof cardFrame>;

export type CardRefresh = z.infer<typeof cardRefresh>;
