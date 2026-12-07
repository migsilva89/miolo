import { z } from 'zod';
import type { UsageCall, UsageSource } from '@miolo/contracts';

export const botUsageModel = z.object({
  role: z.literal('assistant'),
  timestamp: z.number(),
  provider: z.string(),
  model: z.string(),
  usage: z.object({
    totalTokens: z.number(),
    input: z.number(),
    output: z.number(),
    cacheRead: z.number(),
    cacheWrite: z.number(),
    cost: z.object({ total: z.number() }).optional(),
  }),
});

export const botUsageEntry = z.object({
  id: z.number(),
  conversationId: z.number(),
  kind: z.string(),
  model: z.array(z.unknown()).optional(),
  data: z.unknown().optional(),
});

export const botUsageSubmission = z.object({
  type: z.literal('input'),
  conversationId: z.number(),
  entry: z.number(),
  answer: z.number().optional(),
});

export const botUsageConversation = z.object({ id: z.number(), owner: z.object({ taskId: z.number() }).optional() });

export const botUsageTask = z.object({
  id: z.number(),
  kind: z.string(),
  owner: z.number().optional(),
  input: z.unknown(),
});

export const botUsageToolInput = z.object({ assistant: z.number() });

export const botUsageLabel = z.object({ from: z.string() });

export interface BotUsageRecordedCall extends UsageCall {
  runId: string;
  source: UsageSource;
  label: string | null;
}

export type BotUsageEntry = z.infer<typeof botUsageEntry>;

export interface BotUsageCall extends BotUsageRecordedCall {
  botKey: string;
}
