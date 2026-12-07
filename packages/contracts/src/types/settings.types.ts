import { z } from 'zod';

export const settingsTarget = z.object({ instanceId: z.string() });

export const settingsChoicesTarget = settingsTarget.extend({ key: z.string().min(1).max(200) });

export const settingsChoices = z.array(z.object({ value: z.string(), label: z.string() }));

export const settingsSchemaResult = z.object({
  schema: z.json(),
  secretKeys: z.array(z.string()),
});

export const settingsValues = z.record(z.string(), z.json());

export const settingsGetResult = z.object({
  values: settingsValues,
  secrets: z.record(z.string(), z.boolean()),
});

export const settingsSetResult = z.void();

export const settingsSetInput = z.object({
  instanceId: z.string(),
  values: settingsValues,
});

export type SettingsValues = z.infer<typeof settingsValues>;

export type SettingsSchemaResult = z.infer<typeof settingsSchemaResult>;

export type SettingsGetResult = z.infer<typeof settingsGetResult>;

export type SettingsSetInput = z.infer<typeof settingsSetInput>;

export type SettingsTarget = z.infer<typeof settingsTarget>;

export type SettingsChoicesTarget = z.infer<typeof settingsChoicesTarget>;
