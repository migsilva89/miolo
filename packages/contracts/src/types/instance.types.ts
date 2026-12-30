import { z } from 'zod';
import { BOT_COLORS, botSummary } from './bot.types';
import { cardRefresh, cardState } from './card.types';
import { instancePlace } from './instance-place.types';

export const instancePeek = z.object({
  dx: z.number().min(-8000).max(8000),
  dy: z.number().min(-8000).max(8000),
  isPinned: z.boolean(),
});

export const INSTANCE_TINTS = ['faint', 'medium', 'strong'] as const;

export const instanceTint = z.enum(INSTANCE_TINTS);

export const instanceSummary = z.object({
  id: z.string(),
  module: z.string(),
  label: z.string(),
  shortLabel: z.string().nullable(),
  enabled: z.boolean(),
  parts: z.array(z.string()),
  writes: z.array(z.string()).default([]),
  state: cardState,
  place: instancePlace.nullable(),
  peek: instancePeek.nullable(),
  isPeekOn: z.boolean(),
  folder: z.string().nullable(),
  colour: z.enum(BOT_COLORS).nullable(),
  tint: instanceTint,
  isTintOn: z.boolean(),
  refresh: cardRefresh.nullable(),
  dataAt: z.number().nullable().default(null),
  changedAt: z.number().nullable().default(null),
  bots: z.array(botSummary),
});

export const instanceList = z.array(instanceSummary);

export const instanceChangeResult = z.void();

export const instanceTarget = z.object({ instanceId: z.string() });

export const instanceAddInput = z.object({
  module: z.string(),
  label: z.string().min(1).optional(),
});

export const instancePlaceInput = z.object({
  instanceId: z.string(),
  place: instancePlace,
});

export const instanceReorderInput = z.object({ instanceIds: z.array(z.string()).min(1).max(500) });

export const instancePeekInput = z.object({
  instanceId: z.string(),
  peek: instancePeek.nullable().optional(),
  isPeekOn: z.boolean().optional(),
});

export const instanceFolderInput = z.object({
  instanceId: z.string(),
  folder: z.string().trim().max(1024).nullable(),
});

export const INSTANCE_REFRESH_MINUTES = { min: 1, max: 120 } as const;

export const instanceRefreshInput = z.object({
  instanceId: z.string(),
  minutes: z.number().int().min(INSTANCE_REFRESH_MINUTES.min).max(INSTANCE_REFRESH_MINUTES.max).nullable(),
});

export const instanceRenameInput = z.object({
  instanceId: z.string(),
  label: z.string().trim().min(1).optional(),
  shortLabel: z.string().trim().min(1).max(24).nullable().optional(),
});

export const instanceColourInput = z.object({
  instanceId: z.string(),
  colour: z.enum(BOT_COLORS).nullable(),
});

export const instanceTintInput = z.object({
  instanceId: z.string(),
  tint: instanceTint.optional(),
  isTintOn: z.boolean().optional(),
});

export const instanceEnableInput = z.object({
  instanceId: z.string(),
  enabled: z.boolean(),
});

export const INSTANCE_IMPORT_PATH = '/spaces/import';

export const INSTANCE_IMPORT_MAX_BYTES = 1024 ** 3;

export const instanceExportInput = z.object({
  instanceId: z.string(),
  chats: z.boolean(),
});

export const instanceExportResult = z.object({ path: z.string(), leftOut: z.array(z.string()) });

export const instanceImportPreview = z.object({
  importId: z.uuid(),
  label: z.string(),
  module: z.object({
    id: z.string(),
    name: z.string().nullable(),
    version: z.string(),
    installed: z.string().nullable(),
  }),
  bots: z.array(z.object({ name: z.string(), isUnasked: z.boolean() })),
  chats: z.boolean(),
  problem: z.string().nullable(),
});

export const instanceImportAnswer = z.object({
  preview: instanceImportPreview.nullable(),
  refusal: z.string().nullable(),
});

export const instanceImportInput = z.object({ importId: z.uuid() });

export type InstanceColourInput = z.infer<typeof instanceColourInput>;

export type InstanceTintInput = z.infer<typeof instanceTintInput>;

export type InstanceTint = z.infer<typeof instanceTint>;

export type InstanceSummary = z.infer<typeof instanceSummary>;

export type InstancePeek = z.infer<typeof instancePeek>;

export type InstanceTarget = z.infer<typeof instanceTarget>;

export type InstanceAddInput = z.infer<typeof instanceAddInput>;

export type InstancePlaceInput = z.infer<typeof instancePlaceInput>;

export type InstanceReorderInput = z.infer<typeof instanceReorderInput>;

export type InstancePeekInput = z.infer<typeof instancePeekInput>;

export type InstanceFolderInput = z.infer<typeof instanceFolderInput>;

export type InstanceRefreshInput = z.infer<typeof instanceRefreshInput>;

export type InstanceRenameInput = z.infer<typeof instanceRenameInput>;

export type InstanceEnableInput = z.infer<typeof instanceEnableInput>;

export type InstanceExportInput = z.infer<typeof instanceExportInput>;

export type InstanceExportResult = z.infer<typeof instanceExportResult>;

export type InstanceImportPreview = z.infer<typeof instanceImportPreview>;

export type InstanceImportInput = z.infer<typeof instanceImportInput>;

export type InstanceImportAnswer = z.infer<typeof instanceImportAnswer>;
