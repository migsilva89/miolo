import { z } from 'zod';

const settingsProperty = z.looseObject({
  type: z.string().optional(),
  title: z.string().optional(),
  description: z.string().optional(),
  default: z.json().optional(),
  secret: z.boolean().optional(),
  signIn: z.boolean().optional(),
  choices: z.boolean().optional(),
  accounts: z.looseObject({ connector: z.string(), scopes: z.array(z.string()).default([]) }).optional(),
});

export const settingsJsonSchema = z.looseObject({
  properties: z.record(z.string(), settingsProperty).default({}),
  required: z.array(z.string()).default([]),
});

export const settingsPicks = z.array(z.string()).catch([]);

export const settingsText = z.union([z.string(), z.number(), z.boolean()]).transform(String).catch('');

export const settingsFailure = z.object({
  data: z.object({
    fields: z.record(z.string(), z.object({ message: z.string() })),
  }),
});

export type SettingsProperty = z.infer<typeof settingsProperty>;

export const settingsLook = z.enum(['graphite', 'classic']).catch('graphite');

export type SettingsLook = z.infer<typeof settingsLook>;

export const settingsNavSide = z.enum(['right', 'left']).catch('right');

export type SettingsNavSide = z.infer<typeof settingsNavSide>;

export const settingsNavNames = z.enum(['icons', 'names']).catch('icons');

export type SettingsNavNames = z.infer<typeof settingsNavNames>;
