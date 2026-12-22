import { z } from 'zod';
import { BOT_GIVEN_PERMISSIONS, botFace, botSettings } from './bot.types';
import { routineFields } from './routine.types';

export const MODULE_SHOWN_PARTS = ['card', 'board', 'peek', 'tools', 'notes', 'signin', 'data'] as const;

export const moduleBot = z.object({
  name: botSettings.shape.name,
  face: botFace,
  instructions: z.string(),
  about: z.string().max(200).optional(),
  permission: z.enum(BOT_GIVEN_PERMISSIONS).optional(),
  routines: z.array(z.object({
    name: routineFields.shape.name,
    prompt: routineFields.shape.prompt,
    cron: z.string().trim().min(1).max(120),
  })).default([]),
});

export const moduleSummary = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  icon: z.string().nullable(),
  example: z.string().nullable(),
  parts: z.array(z.enum(MODULE_SHOWN_PARTS)),
  single: z.boolean(),
  starter: z.boolean(),
  bots: z.array(moduleBot),
});

export const moduleList = z.array(moduleSummary);

export const moduleIcons = z.record(z.string(), z.string());

export const moduleViews = z.array(z.object({
  id: z.string(),
  js: z.string(),
  css: z.string().nullable(),
}));

export type ModuleViews = z.infer<typeof moduleViews>;

export const moduleStatus = z.array(z.object({
  id: z.string(),
  name: z.string(),
  dir: z.string(),
  isCustom: z.boolean(),
  state: z.enum(['on', 'off', 'broken']),
  reason: z.string(),
  isExample: z.boolean(),
  installed: z.object({
    url: z.string(),
    ref: z.string().nullable(),
    commit: z.string(),
  }).nullable(),
}));

export type ModuleStatus = z.infer<typeof moduleStatus>;

export const moduleLogsInput = z.object({ dir: z.string() });

export const moduleTarget = z.object({ id: z.string() });

export const moduleReloadResult = z.object({ error: z.string().nullable() });

export const moduleFolderInput = z.object({ dir: z.string().trim().min(1) });

export const moduleChangeResult = z.void();

export const moduleLogs = z.array(z.string());

export const moduleLookWidth = z.enum(['phone', 'pane', 'wide']);

export const moduleLookPart = z.enum(['card', 'peek', 'board', 'phone']);

export const moduleLookRequest = z.object({
  id: z.string(),
  instanceId: z.string(),
  tab: z.string().optional(),
  width: moduleLookWidth.optional(),
  click: z.string().optional(),
  parts: z.array(moduleLookPart).min(1).max(4).optional(),
});

export const moduleLookResultInput = z.object({
  id: z.string(),
  pictures: z.array(z.object({
    part: z.enum(['card', 'peek', 'board', 'phone', 'overlay']),
    data: z.string().max(8_000_000),
  })).max(5),
  notes: z.array(z.string().max(500)).max(10).optional(),
});

export type ModuleBotSuggestion = z.infer<typeof moduleBot>;

export type ModuleSummary = z.infer<typeof moduleSummary>;

export type ModuleTarget = z.infer<typeof moduleTarget>;

export type ModuleFolderInput = z.infer<typeof moduleFolderInput>;

export const moduleInstallInput = z.object({
  url: z.string().trim().min(1),
  ref: z.string().trim().min(1).nullable().optional(),
});

export type ModuleInstallInput = z.infer<typeof moduleInstallInput>;

export const moduleInstallResult = z.object({ id: z.string().nullable(), error: z.string().nullable() });

export const moduleUpdateCheck = z.object({
  current: z.string(),
  latest: z.string(),
  hasUpdate: z.boolean(),
});

export type ModuleUpdateCheck = z.infer<typeof moduleUpdateCheck>;

export const moduleUpdateCheckResult = z.object({ check: moduleUpdateCheck.nullable(), error: z.string().nullable() });

export const moduleExampleInput = z.object({ id: z.string(), on: z.boolean() });

export type ModuleLookRequest = z.infer<typeof moduleLookRequest>;
export type ModuleLookWidth = z.infer<typeof moduleLookWidth>;
export type ModuleLookPart = z.infer<typeof moduleLookPart>;
export type ModuleLookResultInput = z.infer<typeof moduleLookResultInput>;
