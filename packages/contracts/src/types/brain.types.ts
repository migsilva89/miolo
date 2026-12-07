import { z } from 'zod';

export const brainPointKind = z.enum(['card', 'bot', 'routine', 'note', 'file', 'memory', 'bookmark']);

export const BRAIN_TONES = ['teal', 'sky', 'violet', 'orchid', 'rose', 'amber', 'green'] as const;

export const brainTone = z.enum(BRAIN_TONES);

export const brainPoint = z.object({
  id: z.string(),
  kind: brainPointKind,
  label: z.string(),
  source: z.string(),
  excerpt: z.string(),
  group: z.string(),
  tone: brainTone.nullable(),
});

export const brainLink = z.object({
  source: z.string(),
  target: z.string(),
});

export const BRAIN_LOOK_LEVEL = { min: 0.2, max: 2 } as const;

export const BRAIN_LOOK_GROUPS_MAX = 60;

const brainLookLevel = z.number().min(BRAIN_LOOK_LEVEL.min).max(BRAIN_LOOK_LEVEL.max);

export const brainLookColour = z.string().regex(/^#[0-9a-f]{6}$/iu, 'A colour as #rrggbb, such as #8fe0b4.');

export const brainLook = z.object({
  brightness: brainLookLevel.default(1),
  glow: z.number().min(0).max(BRAIN_LOOK_LEVEL.max).default(1),
  colours: z.record(z.string().max(40), brainLookColour).refine((colours) => Object.keys(colours).length <= BRAIN_LOOK_GROUPS_MAX, 'Too many group colours.').default({}),
});

export const BRAIN_LOOK_DEFAULT: BrainLook = { brightness: 1, glow: 1, colours: {} };

export const brainGraph = z.object({
  points: z.array(brainPoint),
  links: z.array(brainLink),
  look: brainLook,
});

export const brainReadInput = z.object({ id: z.string() });

export const brainReadResult = z.object({
  id: z.string(),
  label: z.string(),
  text: z.string(),
});

export type BrainPointKind = z.infer<typeof brainPointKind>;

export type BrainPoint = z.infer<typeof brainPoint>;

export type BrainLink = z.infer<typeof brainLink>;

export type BrainGraph = z.infer<typeof brainGraph>;

export type BrainReadInput = z.infer<typeof brainReadInput>;

export type BrainReadResult = z.infer<typeof brainReadResult>;

export type BrainTone = z.infer<typeof brainTone>;

export type BrainLook = z.infer<typeof brainLook>;
