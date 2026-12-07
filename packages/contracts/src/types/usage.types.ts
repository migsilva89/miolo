import { z } from 'zod';
import { botFace } from './bot.types';

export const usageSource = z.enum(['chat', 'routine', 'workflow', 'subagent', 'memory', 'skill', 'search', 'fetch', 'other']);

export const usageInput = z.object({
  days: z.literal([7, 30, 90]),
  instanceId: z.string().optional(),
  botId: z.string().optional(),
  day: z.number().int().optional(),
  source: usageSource.optional(),
  offset: z.number().int().nonnegative().max(100_000).default(0),
});

export const usageMeasure = z.object({
  calls: z.number().int().nonnegative(),
  tokens: z.number(),
  input: z.number(),
  output: z.number(),
  cacheRead: z.number(),
  cacheWrite: z.number(),
  cost: z.number(),
  priced: z.number().int().nonnegative(),
});

export const usageCall = z.object({
  at: z.number(),
  provider: z.string(),
  model: z.string(),
  usage: usageMeasure,
});

const usageActivity = z.object({
  id: z.string(),
  botKey: z.string(),
  at: z.number(),
  source: usageSource,
  label: z.string().nullable(),
  usage: usageMeasure,
  calls: z.array(usageCall),
});

export const usageReport = z.object({
  totals: usageMeasure,
  bots: z.array(z.object({
    key: z.string(),
    botId: z.string(),
    instanceId: z.string(),
    space: z.string(),
    name: z.string(),
    face: botFace,
    usage: usageMeasure,
  })),
  models: z.array(z.object({
    provider: z.string(),
    model: z.string(),
    usage: usageMeasure,
  })),
  days: z.array(z.object({ at: z.number(), bots: z.record(z.string(), usageMeasure) })),
  activity: z.array(usageActivity),
  more: z.boolean(),
  partial: z.boolean(),
  undated: z.boolean(),
});

export type UsageInput = z.infer<typeof usageInput>;
export type UsageReport = z.infer<typeof usageReport>;
export type UsageMeasure = z.infer<typeof usageMeasure>;
export type UsageSource = z.infer<typeof usageSource>;
export type UsageCall = z.infer<typeof usageCall>;
export type UsageActivity = z.infer<typeof usageActivity>;
