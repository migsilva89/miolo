import { ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable';
import { MEMORY_TEXT_LIMIT, memoryChange, memoryItem, memoryLearning, usageCall } from '@miolo/contracts';
import { Type } from 'typebox';
import { z } from 'zod';
import { skillIdea } from './skill.types';
import type { BotOpen } from './bot.types';
import type { SkillIdea } from './skill.types';
import type { BotCloseMemoryChoice, MemoryChange, MemoryItem } from '@miolo/contracts';

const memoryLog = z.object({
  afterEntryId: z.number(),
  changes: z.array(memoryChange),
});

const memoryRecapState = z.object({
  reviewedEntry: z.number().default(0),
  answers: z.number().default(0),
});

export const memoryUsage = z.object({
  learning: memoryLearning.nullable().default(null),
  learningUndated: z.boolean().optional(),
  usageResetAt: z.number().optional(),
  usageEvents: z.array(usageCall.extend({
    id: z.string(),
    source: z.enum(['memory', 'skill', 'search', 'fetch']),
  })).default([]),
});

export type MemoryUsageData = z.infer<typeof memoryUsage>;

export const memoryFile = memoryUsage.extend({
  memories: z.array(memoryItem).default([]),
  reviewedEntry: z.number().optional(),
  answers: z.number().optional(),
  reviews: z.record(z.string(), memoryRecapState).default({}),
  log: z.array(memoryLog).default([]),
}).transform(({ reviewedEntry, answers, reviews, ...file }) => ({
  ...file,
  reviews: reviewedEntry === undefined && answers === undefined
    ? reviews
    : { [String(ROOT_CONVERSATION_ID)]: { reviewedEntry: reviewedEntry ?? 0, answers: answers ?? 0 }, ...reviews },
}));

export const memoryRememberInput = z.object({
  text: z.string().trim().min(1).max(MEMORY_TEXT_LIMIT),
  memoryId: z.string().optional(),
  always: z.boolean().optional(),
}).strict();

export const memorySpaceRememberInput = memoryRememberInput.omit({ always: true }).strict();

export const memoryForgetInput = z.object({ memoryId: z.string() }).strict();

export const memorySearchInput = z.object({ query: z.string().trim().min(1).max(256) }).strict();

export const memoryRememberParameters = Type.Unsafe<z.infer<typeof memoryRememberInput>>(z.toJSONSchema(memoryRememberInput));

export const memorySpaceRememberParameters = Type.Unsafe<z.infer<typeof memorySpaceRememberInput>>(z.toJSONSchema(memorySpaceRememberInput));

export const memoryForgetParameters = Type.Unsafe<z.infer<typeof memoryForgetInput>>(z.toJSONSchema(memoryForgetInput));

export const memorySearchParameters = Type.Unsafe<z.infer<typeof memorySearchInput>>(z.toJSONSchema(memorySearchInput));

const memoryRecapAnswer = z.object({
  operations: z.array(z.discriminatedUnion('type', [
    z.object({
      type: z.literal('add'),
      text: z.string().trim().min(1).max(MEMORY_TEXT_LIMIT),
      always: z.boolean().default(false),
    }),
    z.object({
      type: z.literal('update'),
      memoryId: z.string(),
      text: z.string().trim().min(1).max(MEMORY_TEXT_LIMIT),
    }),
    z.object({ type: z.literal('forget'), memoryId: z.string() }),
  ])).max(20),
  skill: skillIdea.nullable().catch(null).default(null),
});

export const memoryRecapReply = z.string().transform((text, context) => {
  try {
    return JSON.parse(text);
  } catch {
    context.addIssue({ code: 'custom', message: 'The review did not answer JSON' });

    return z.NEVER;
  }
}).pipe(memoryRecapAnswer);

export type MemoryFile = z.infer<typeof memoryFile>;
export type MemoryRecapState = z.infer<typeof memoryRecapState>;

export type MemoryActor = 'bot' | 'review' | 'owner';

export type MemoryOp =
  | { type: 'add'; text: string; always: boolean | null }
  | { type: 'update'; memoryId: string; text: string; always: boolean | null }
  | { type: 'forget'; memoryId: string }
  | { type: 'giveBack'; memoryId: string };

export interface MemoryRecapProposal {
  status: 'nothing' | 'failed' | 'ready';
  conversationId: number;
  latest: number;
  ops: MemoryOp[];
  changes: MemoryChange[];
  skill: { idea: SkillIdea; context: string; secrets: string[] } | null;
}

export interface MemoryRecapPending {
  reviewId: string;
  proposal: MemoryRecapProposal;
  timer: ReturnType<typeof setTimeout>;
}

export interface MemoryRecapCloseParams {
  open: Pick<BotOpen, 'conversation'>;
  memory: BotCloseMemoryChoice | undefined;
}

export interface MemoryRecapApplyParams {
  proposal: MemoryRecapProposal;
  keep: number[] | 'all';
}

export interface MemoryApplied {
  memories: MemoryItem[];
  changes: MemoryChange[];
  refused: string[];
}

export interface MemoryBlock {
  shown: MemoryItem[];
  hidden: number;
}

export interface MemoryScope {
  kind: 'bot' | 'space';
  path: string;
  limit: number;
}
