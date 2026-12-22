import { BOT_GIVEN_PERMISSIONS, botModel, botSettings } from '@miolo/contracts';
import { Type } from 'typebox';
import { z } from 'zod';
import type { BotTargetParams } from './bot.types';
import type * as ContractsTypes from '@miolo/contracts';

const botManageFields = botSettings.pick({
  on: true,
  name: true,
  face: true,
  model: true,
  fallback: true,
  thinking: true,
  instructions: true,
  inherit: true,
  sharedSkills: true,
  sharedMcp: true,
  spaces: true,
});

export const botManageGet = z.object({
  botId: z.string().min(1).max(256).optional().describe('A bot ID from bot_list; leave it out for yourself.'),
}).strict();

export const botManageCreate = botManageFields.partial().required({ name: true }).extend({
  spaceId: z.string().min(1).max(128).describe('The space the bot belongs to: the first part of a bot ID.'),
  permission: z.enum(BOT_GIVEN_PERMISSIONS).optional().describe('Its access, as the owner chose: read-only (only reads), ask (asks before every write), auto (writes what the owner asked for, asks about anything else) or full (writes without asking, the default). Only a bot that looks after spaces may set it.'),
}).strict();

export const botManageUpdate = botManageFields.extend({
  inherit: botSettings.shape.inherit.unwrap(),
  sharedSkills: botSettings.shape.sharedSkills.unwrap(),
  sharedMcp: botSettings.shape.sharedMcp.unwrap(),
  spaces: botSettings.shape.spaces.unwrap(),
}).partial().extend({
  botId: z.string().min(1).max(256).describe('A bot ID from bot_list, or your own.'),
}).strict();

export const botManageDelete = z.object({
  botId: z.string().min(1).max(256).describe('A bot ID from bot_list.'),
}).strict();

export const botManageSwapModels = z.object({
  botIds: z.array(z.string().min(1).max(256)).min(1).max(1000).refine((ids) => new Set(ids).size === ids.length),
  from: botModel,
  to: botModel,
  includeFallbacks: z.boolean().default(false),
}).strict();

export const botManageGetParameters = Type.Unsafe<z.input<typeof botManageGet>>(z.toJSONSchema(botManageGet, { io: 'input' }));
export const botManageCreateParameters = Type.Unsafe<z.input<typeof botManageCreate>>(z.toJSONSchema(botManageCreate, { io: 'input' }));
export const botManageUpdateParameters = Type.Unsafe<z.input<typeof botManageUpdate>>(z.toJSONSchema(botManageUpdate, { io: 'input' }));
export const botManageDeleteParameters = Type.Unsafe<z.input<typeof botManageDelete>>(z.toJSONSchema(botManageDelete, { io: 'input' }));
export const botManageSwapModelsParameters = Type.Unsafe<z.input<typeof botManageSwapModels>>(z.toJSONSchema(botManageSwapModels, { io: 'input' }));

export interface BotManage {
  get: (params: BotTargetParams) => ContractsTypes.BotSettings;
  create: (instanceId: string, values: ContractsTypes.BotSettings) => Promise<string>;
  set: (params: { instanceId: string; botId: string }, values: ContractsTypes.BotSettings) => Promise<void>;
  remove: (params: BotTargetParams, by: ContractsTypes.TrashBy) => Promise<void>;
  loses: (params: BotTargetParams) => Promise<{ chats: number; memories: number; routines: number }>;
  log: (line: BotManageActivityLine) => void;
  activity: (params: { limit: number; botId?: string }) => string[];
}

export type BotManageActivityOutcome = 'done' | 'proposed' | 'denied' | 'failed' | 'auto-allowed';

export interface BotManageActivityLine {
  bot: { instanceId: string; botId: string; name: string };
  tool: string;
  summary: string;
  outcome: BotManageActivityOutcome;
}

export const botManageActivityList = z.object({ limit: z.number().int().min(1).max(200).catch(50), botId: z.string().optional() }).catch({ limit: 50 });

const botManageActivityValue = z.union([z.string(), z.number(), z.boolean()]).optional();

export const botManageActivityArgs = z.object({
  botId: botManageActivityValue,
  name: botManageActivityValue,
  spaceId: botManageActivityValue,
  label: botManageActivityValue,
  module: botManageActivityValue,
  id: botManageActivityValue,
  routineId: botManageActivityValue,
  on: botManageActivityValue,
}).catch({});

