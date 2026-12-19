import type { CardChange, CardState } from './card.types';
import type { ConnectorWay } from './connector.types';
import type { InstanceContext } from './instance.types';
import type { BotFace, BotGivenPermission, CardData } from '@miolo/contracts';
import type { z } from 'zod';

export interface ModuleDefinition {
  id: string;
  name: string;
  description?: string;
  icon?: string;
  example?: string;
  version: string;
  requires?: string[];
  single?: boolean;
  starter?: boolean;
  hidden?: boolean;
  requirements?: { miolo?: string };
  refresh?: number;
}

export type ModuleSettings = z.ZodObject;

export interface ModuleReadOptions {
  isFresh: boolean;
}

export type ModuleState<Settings extends object = object> = (context: InstanceContext<Settings>, options: ModuleReadOptions) => CardState | Promise<CardState>;

export type ModuleData<Settings extends object = object> = (context: InstanceContext<Settings>, options: ModuleReadOptions) => CardData | Promise<CardData>;

export type ModuleToolResult = { kind: string; data: CardData; text?: string; changes?: CardChange[] } | { text: string; changes: CardChange[] };

export interface ModuleTool<Settings extends object = object, Input extends z.ZodObject = z.ZodObject> {
  name: string;
  description: string;
  input: Input;
  writes?: boolean;
  changes?: boolean;
  isBoardOnly?: boolean;
  ask?(input: z.output<Input>): string | Promise<string>;
  run(input: z.output<Input>, context: InstanceContext<Settings>): string | ModuleToolResult | Promise<string | ModuleToolResult>;
}

export type ModuleTools<Settings extends object = object> = ModuleTool<Settings>[];

export interface ModuleSignInStart {
  status: 'started';
  userCode: string;
  verificationUri: string;
  deviceCode: string;
  intervalSeconds: number;
  expiresInSeconds: number;
}

export type ModuleSignInPoll = { status: 'pending' } | { status: 'slower' } | { status: 'done'; secret: string } | { status: 'failed'; reason: string };

export interface ModuleSignInDeviceFlow<Settings extends object = object> {
  start(context: InstanceContext<Settings>): Promise<ModuleSignInStart | { status: 'failed'; reason: string }>;
  poll(context: InstanceContext<Settings>, deviceCode: string): Promise<ModuleSignInPoll>;
}

export interface ModuleSignInFound {
  account: string;
  secret: string;
}

export interface ModuleSignIn<Settings extends object = object> {
  name: string;
  deviceFlow: ModuleSignInDeviceFlow<Settings> | null;
  found(context: InstanceContext<Settings>): Promise<ModuleSignInFound | null>;
  account(context: InstanceContext<Settings>, secret: string): Promise<string | null>;
}

export interface ModuleNote {
  id: string;
  title: string;
  body: string;
  links: string[];
  group?: string;
  tone?: 'teal' | 'sky' | 'violet' | 'orchid' | 'rose' | 'amber' | 'green';
}

export type ModuleNotes<Settings extends object = object> = (context: InstanceContext<Settings>) => ModuleNote[] | Promise<ModuleNote[]>;

export interface ModuleChoice {
  value: string;
  label: string;
}

export type ModuleChoices<Settings extends object = object> = (context: InstanceContext<Settings>, key: string) => ModuleChoice[] | Promise<ModuleChoice[]>;

export interface ModuleBotRoutine {
  name: string;
  prompt: string;
  cron: string;
}

export interface ModuleBot {
  name: string;
  face: BotFace;
  instructions: string;
  about?: string;
  permission?: BotGivenPermission;
  routines?: ModuleBotRoutine[];
}

export type ModuleBots = ModuleBot[];

export interface ModuleEventKind {
  id: string;
  label: string;
  description: string;
}

export interface ModuleEvent {
  kind: string;
  key: string;
  title: string;
  text: string;
}

export interface ModuleEventCheck {
  since: string;
  events: ModuleEvent[];
}

export interface ModuleEvents<Settings extends object = object> {
  kinds: ModuleEventKind[];
  check(context: InstanceContext<Settings>, since: string | null): ModuleEventCheck | Promise<ModuleEventCheck>;
}

export interface ModuleConnector {
  id: string;
  name: string;
  icon: string;
  ways: ConnectorWay[];
}
