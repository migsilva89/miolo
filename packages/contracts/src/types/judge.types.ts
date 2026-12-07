import { z } from 'zod';

export const JUDGE_KEY = 'typesafe';

export const JUDGE_BARS = { safe: 0.9, askFirst: 0.1 } as const;

export const judgeSource = z.enum(['openrouter', 'typesafe', 'opencode', 'cloudflare-workers-ai']);

export const judgeRule = z.object({
  when: z.string().trim().min(1).max(300),
  behavior: z.enum(['allow', 'ask']),
});

export const judgeRules = z.array(judgeRule).max(50);

export const judgeState = z.object({
  source: judgeSource.nullable(),
  ready: z.record(judgeSource, z.boolean()),
  rules: judgeRules,
});

export const judgeInput = z.object({
  source: judgeSource.nullable(),
  key: z.string().trim().min(8).max(400).optional(),
});

export const judgeSaveResult = z.object({
  ok: z.boolean(),
  reason: z.string().nullable(),
  state: judgeState,
});

export type JudgeSource = z.infer<typeof judgeSource>;

export type JudgeRule = z.infer<typeof judgeRule>;

export type JudgeState = z.infer<typeof judgeState>;

export type JudgeInput = z.infer<typeof judgeInput>;

export type JudgeSaveResult = z.infer<typeof judgeSaveResult>;
