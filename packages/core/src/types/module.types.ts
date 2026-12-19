import * as contracts from '@miolo/contracts';
import * as zod from 'zod';
import { z } from 'zod';
import type { ModuleProcessInvoke, ModuleProcessReady } from './module-process.types';
import type * as ModuleKitTypes from '@miolo/module-kit';

export type { ModuleSettings } from '@miolo/module-kit';

export type ModulePart = 'settings' | 'state' | 'notes' | 'data' | 'tools' | 'signin' | 'bots' | 'choices' | 'events' | ModuleView;

export type ModuleView = 'card' | 'board' | 'peek' | 'results';

export type ModulePartExport =
  | ModuleKitTypes.ModuleSettings
  | ModuleKitTypes.ModuleState
  | ModuleKitTypes.ModuleNotes
  | ModuleKitTypes.ModuleData
  | ModuleKitTypes.ModuleTools
  | ModuleKitTypes.ModuleSignIn
  | ModuleKitTypes.ModuleBots
  | ModuleKitTypes.ModuleChoices
  | ModuleKitTypes.ModuleEvents;

export interface ModuleChecked {
  definition: ModuleKitTypes.ModuleDefinition;
  settings?: ModuleKitTypes.ModuleSettings;
  state?: ModuleKitTypes.ModuleState;
  notes?: ModuleKitTypes.ModuleNotes;
  data?: ModuleKitTypes.ModuleData;
  tools?: ModuleKitTypes.ModuleTools;
  signin?: ModuleKitTypes.ModuleSignIn;
  bots?: ModuleKitTypes.ModuleBots;
  choices?: ModuleKitTypes.ModuleChoices;
  events?: ModuleKitTypes.ModuleEvents;
}

export interface ModuleLoaded extends ModuleChecked {
  dir: string;
  parts: Set<ModulePart>;
  view: ModuleViewBundle | null;
  stop?: () => Promise<void>;
}

export type ModuleRegistry = Map<string, ModuleLoaded>;

export type ModuleCallArgs = (object | string)[];

export type ModuleSignInPart = ModuleKitTypes.ModuleSignIn;

export type ModuleBroken = Map<string, string>;

export interface ModuleSource {
  dir: string;
  isCustom: boolean;
}

export interface ModuleFound {
  modules: ModuleRegistry;
  broken: ModuleBroken;
  off: Set<string>;
  sources: Map<string, ModuleSource>;
}

export interface ModuleServiceState {
  found: ModuleFound;
  roots: string[];
  isCustomAllowed: boolean;
  queue: Promise<void>;
  errors: Map<string, string>;
  looks: Map<string, ModuleLook>;
  lookListeners: Map<number, (request: contracts.ModuleLookRequest) => void>;
  lookListenerNext: number;
}

export interface ModuleLook {
  instanceId: string;
  tab?: string;
  width?: contracts.ModuleLookWidth;
  click?: string;
  parts?: contracts.ModuleLookPart[];
  listener: number | null;
  resolve: (shown: Pick<contracts.ModuleLookResultInput, 'pictures' | 'notes'>) => void;
}

export type ModuleFiles = { part: ModulePart; file: string }[];

export interface ModuleViewBundle {
  js: string;
  css: string | null;
}

export interface ModuleBuilt {
  hash: string;
  service: string;
  view: ModuleViewBundle | null;
}

export interface ModuleBuildParams {
  dir: string;
  id: string;
  buildDir: string;
  depsDir: string;
  shippedDir: string | null;
  hostDir: string;
  stamp: string;
  service: Partial<Record<string, string>>;
  views: Partial<Record<string, string>>;
}

export interface ModuleBundleParams {
  dir: string;
  files: Partial<Record<string, string>>;
  outDir: string;
  entryDir: string;
  name: string;
  isView: boolean;
  hostDir: string;
  depsDir: string;
}

export interface ModuleServiceDeps {
  roots: string[];
  buildDir: string;
  depsDir: string;
  shippedDir: string | null;
  hostDir: string;
  stamp: string;
  isCustom: (dir: string) => boolean;
  isCustomAllowed: boolean;
  workerCommand: string[];
  logs: Map<string, string[]>;
  secret: (instanceId: string, key: string) => Promise<string | null>;
  onBroken: (dir: string, reason: string) => void;
  onChanged: (id?: string) => void;
  onToolLate: (instanceId: string) => void;
  version: string;
  installDir: string;
  examples: () => string[];
  onAllow: () => Promise<void>;
}

export interface ModuleContext extends ModuleServiceDeps {
  state: ModuleServiceState;
}

export interface ModuleProcessParams {
  bundle: string;
  dir: string;
  view: ModuleViewBundle | null;
  parts: Set<ModulePart>;
  workerCommand: string[];
  logs: Map<string, string[]>;
  secret: (instanceId: string, key: string) => Promise<string | null>;
  onBroken: (reason: string) => void;
  onToolLate: (instanceId: string) => void;
  next: (id: string) => Promise<ModuleLoaded | undefined>;
}

export interface ModuleProxyParams {
  ready: ModuleProcessReady;
  dir: string;
  view: ModuleViewBundle | null;
  parts: Set<ModulePart>;
  call: (invoke: Omit<ModuleProcessInvoke, 'type' | 'requestId'>, isChange?: boolean) => Promise<z.core.util.JSONType | undefined>;
  onContext: (context: ModuleKitTypes.InstanceContext) => void;
}

export const moduleDefinition = z.object({
  id: z.string().regex(/^[a-z0-9][a-z0-9-]*$/u, 'use lowercase letters, digits and dashes'),
  name: z.string().min(1),
  description: z.string().optional(),
  icon: z.string().min(1).max(8000).optional(),
  example: z.string().min(1).max(200).optional(),
  version: z.string().min(1),
  requires: z.array(z.string()).optional(),
  single: z.boolean().optional(),
  starter: z.boolean().optional(),
  hidden: z.boolean().optional(),
  requirements: z.object({ miolo: z.string().min(1).optional() }).optional(),
  refresh: z.number().int().min(contracts.INSTANCE_REFRESH_MINUTES.min).max(contracts.INSTANCE_REFRESH_MINUTES.max).optional(),
});

export const modulePackageJson = z.looseObject({
  dependencies: z.record(z.string(), z.string()).optional(),
  os: z.unknown().optional(),
  cpu: z.unknown().optional(),
  gypfile: z.boolean().optional(),
});

export const moduleSettingsJson = z.object({
  properties: z.record(z.string(), z.looseObject({
    secret: z.boolean().optional(),
    folder: z.boolean().optional(),
    signIn: z.boolean().optional(),
    accounts: z.looseObject({ connector: z.string(), scopes: z.array(z.string()).optional() }).optional(),
    env: contracts.botSecretRule.shape.name.optional(),
    hosts: contracts.botSecretRule.shape.hosts.optional(),
  })).optional(),
}).loose();

export type ModuleSettingsJson = z.infer<typeof moduleSettingsJson>;

const moduleBots = z.array(contracts.moduleBot).refine((bots) => new Set(bots.map((bot) => bot.name)).size === bots.length, 'two bots have the same name');

const moduleCall = z.function();

const moduleSchema = z.looseObject({ _zod: z.looseObject({ def: z.looseObject({ type: z.literal('object') }) }) });

export const moduleParts = z.object({
  settings: moduleSchema.optional(),
  state: moduleCall.optional(),
  notes: moduleCall.optional(),
  data: moduleCall.optional(),
  choices: moduleCall.optional(),
  tools: z.array(z.looseObject({
    name: z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/u, 'use up to 64 letters, digits, dashes and underscores'),
    description: z.string().min(1),
    input: moduleSchema,
    writes: z.boolean().optional(),
    changes: z.boolean().optional(),
    isBoardOnly: z.boolean().optional(),
    ask: moduleCall.optional(),
    run: moduleCall,
  })).refine((tools) => new Set(tools.map((tool) => tool.name)).size === tools.length, 'two tools have the same name').optional(),
  signin: z.looseObject({
    name: z.string().min(1),
    deviceFlow: z.looseObject({ start: moduleCall, poll: moduleCall }).nullable(),
    found: moduleCall,
    account: moduleCall,
  }).optional(),
  bots: moduleBots.optional(),
  events: z.looseObject({
    kinds: z.array(z.object({
      id: z.string().regex(/^[a-z0-9_.-]{1,64}$/u),
      label: z.string().min(1).max(80),
      description: z.string().max(400),
    })),
    check: moduleCall,
  }).optional(),
});

export type ModuleServiceExports = Partial<Record<string, ModulePartExport | ModuleKitTypes.ModuleDefinition>>;

export type ModuleFactory = (require: (name: string) => object) => ModuleServiceExports;

export const moduleServiceHosts = new Map<string, object>([
  ['zod', zod],
  ['@miolo/contracts', contracts],
  ['@miolo/module-kit', {}],
]);

export const moduleToolOutput = z.union([
  z.string().transform((text) => ({ text, result: null, changes: [] })),
  z.object({
    kind: z.string(),
    data: z.json(),
    text: z.string().optional(),
    changes: contracts.cardChanges.default([]),
  }).transform(({ kind, data, text, changes }) => ({ text: text ?? JSON.stringify(data), result: { kind, data }, changes })),
  z.object({
    text: z.string(),
    changes: contracts.cardChanges,
  }).transform(({ text, changes }) => ({ text, result: null, changes })),
]);

export const moduleGitSources = z.partialRecord(z.string(), z.object({
  url: z.string(),
  ref: z.string().nullable(),
  commit: z.string(),
}));

export type ModuleGitSources = z.infer<typeof moduleGitSources>;

export interface ModuleGitRequest {
  url: string;
  ref: string | null;
}

export interface ModuleGitFetched {
  staging: string;
  id: string;
  commit: string;
}

export const moduleToolExamplesInput = z.object({
  module: z.string().optional().describe('A module id from the catalogue, to list its files'),
  file: z.string().optional().describe('A file of that module, to read it'),
  files: z.array(z.string()).max(20).optional().describe('Several files of that module, read in one call'),
});

export const moduleToolAllowInput = z.object({});

export const moduleToolNewInput = z.object({
  id: z.string().regex(/^[a-z0-9][a-z0-9-]*$/u, 'use lowercase letters, digits and dashes').max(40),
  name: z.string().min(1).max(60),
  description: z.string().max(200).optional(),
  icon: z.string().min(1).max(8).optional().describe('One emoji'),
  miniBoard: z.boolean().default(false).describe('Whether the space gets a mini Board (peek.tsx) under its card; only when the owner said yes to one'),
});

export const moduleToolWriteInput = z.object({
  id: z.string().min(1),
  path: z.string().min(1).max(200).describe('The file, relative to the module folder, like card.tsx'),
  content: z.string().max(200_000),
});

export const moduleToolEditInput = z.object({
  id: z.string().min(1),
  path: z.string().min(1).max(200).describe('The file, relative to the module folder, like card.tsx'),
  edits: z.array(z.object({
    oldText: z.string().min(1).describe('Exact text to replace; it must appear once in the file'),
    newText: z.string().max(200_000),
  })).min(1).max(20),
});

export const moduleToolTargetInput = z.object({ id: z.string().min(1) });

export const moduleToolImportInput = z.object({ dir: z.string().min(1).describe('The folder of a module made outside Miolo: the one holding its module.ts') });

export const moduleImportDefinition = z.object({ id: moduleToolNewInput.shape.id, name: z.string().min(1).max(60) });

export const moduleToolScopeInput = z.object({ id: z.string().optional(), spaceId: z.string().optional() });

export const moduleToolLookInput = z.object({
  spaceId: z.string().min(1),
  tab: z.string().min(1).max(80).optional().describe('The text of a tab on the Board to open before the picture'),
  width: z.enum(['phone', 'pane', 'wide']).optional().describe('Draw only the Board, this wide: phone (390 px), pane (600 px) or wide (1280 px)'),
  click: z.string().min(1).max(120).optional().describe('The text of a button, link or row to press before the picture, such as one that opens a dialog'),
  parts: z.array(z.enum(['card', 'peek', 'board', 'phone'])).min(1).max(4).optional().describe('Which pictures to take when no tab, width or click is given: card, peek (mini Board), board, phone (the Board 390 px wide). Default: card and board'),
});

export type ModuleToolRun<Input> = (input: Input) => Promise<string | { text: string; images: { data: string; mimeType: string }[] }>;

export interface ModuleToolScope {
  modules: string[] | null;
  spaces: string[];
  sharedWith: (id: string) => string[];
}

export interface ModuleToolSpec<Input extends z.ZodObject> {
  name: string;
  description: string;
  input: Input;
  ask: ((input: z.infer<Input>) => string) | null;
  run: ModuleToolRun<z.infer<Input>>;
}

export interface ModuleLookWatchParams {
  signal?: AbortSignal;
}
