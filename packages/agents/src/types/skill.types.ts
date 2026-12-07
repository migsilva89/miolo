import { botSkillNote } from '@miolo/contracts';
import { z } from 'zod';

const skillLearnedEntry = z.object({
  slug: z.string(),
  name: z.string(),
  description: z.string(),
  updatedAt: z.number(),
});

export const skillLearnedFile = z.object({
  note: botSkillNote.extend({ conversationId: z.number().optional() }).nullable().default(null),
  context: z.string().default(''),
  skills: z.array(skillLearnedEntry).default([]),
  declined: z.array(z.string()).default([]),
});

export const skillIdea = z.object({
  kind: z.enum(['new', 'improve']),
  slug: z.string().max(64).optional(),
  title: z.string().trim().min(2).max(80),
  why: z.enum(['mistake', 'shortcut', 'stale']),
  lesson: z.string().trim().min(1).max(1000),
});

export const skillDraft = z.string().transform((text, context) => {
  try {
    return JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
  } catch {
    context.addIssue({ code: 'custom', message: 'The writer did not answer JSON' });

    return z.NEVER;
  }
}).pipe(z.object({
  summary: z.string().trim().min(1).max(500),
  body: z.string().trim().min(1).max(12_000),
}));

export type SkillLearnedFile = z.infer<typeof skillLearnedFile>;
export type SkillIdea = z.infer<typeof skillIdea>;
export interface SkillText {
  description: string;
  instructions: string;
}
