import { z } from 'zod';

export const MEMORY_TEXT_LIMIT = 500;

export const MEMORY_PER_BOT = 256;

export const MEMORY_SPACE_LIMIT = 32;

export const memoryItem = z.object({
  id: z.string(),
  text: z.string().trim().min(1).max(MEMORY_TEXT_LIMIT),
  origin: z.enum(['manual', 'learned']),
  always: z.boolean(),
  isOwners: z.boolean(),
  createdAt: z.number(),
  updatedAt: z.number(),
});

export const memoryTarget = z.object({
  instanceId: z.string(),
  botId: z.string().nullable(),
});

export const memoryLearning = z.object({
  reviews: z.number().int().nonnegative(),
  tokens: z.number().nonnegative(),
  cost: z.number().nonnegative(),
  since: z.number(),
});

export const memoryList = z.object({
  memories: z.array(memoryItem),
  limit: z.number(),
  learning: memoryLearning.nullable(),
});

export const memorySaveInput = memoryTarget.extend({
  memoryId: z.string().nullable().default(null),
  text: z.string().trim().min(1).max(MEMORY_TEXT_LIMIT),
  always: z.boolean().nullable().default(null),
});

export const memoryGiveBackInput = memoryTarget.extend({ memoryId: z.string() });

export const memoryRemoveInput = memoryTarget.extend({ memoryIds: z.array(z.string()).min(1).max(MEMORY_PER_BOT) });

export const memoryChange = z.object({
  action: z.enum(['saved', 'updated', 'forgotten']),
  text: z.string(),
  previousText: z.string().nullable(),
});

export const memoryChangeResult = z.void();

export type MemoryItem = z.infer<typeof memoryItem>;
export type MemoryTarget = z.infer<typeof memoryTarget>;
export type MemoryList = z.infer<typeof memoryList>;

export type MemoryLearning = z.infer<typeof memoryLearning>;
export type MemorySaveInput = z.infer<typeof memorySaveInput>;
export type MemoryGiveBackInput = z.infer<typeof memoryGiveBackInput>;
export type MemoryRemoveInput = z.infer<typeof memoryRemoveInput>;
export type MemoryChange = z.infer<typeof memoryChange>;
