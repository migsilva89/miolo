import { z } from 'zod';
import type { ConfigService } from '../services/config/config.service';
import type { SecretService } from '../services/secret/secret.service';
import type { Config, ConfigInstance, configTrashEntry } from './config.types';
import type { ModuleBroken, ModuleLoaded, ModuleRegistry } from './module.types';
import type * as ContractsTypes from '@miolo/contracts';
import type { InstanceAccount, InstanceContext } from '@miolo/module-kit';

export type InstanceTrashEntry = z.infer<typeof configTrashEntry>;

export type InstanceTrashBot = Extract<InstanceTrashEntry, { kind: 'bot' }>;

export type InstanceTrashSpace = Extract<InstanceTrashEntry, { kind: 'space' }>;

export interface InstanceTrashDeleteParams extends ContractsTypes.TrashTarget {
  action?: 'deleted' | 'expired';
}

export interface InstanceRemovalLine {
  action: 'removed' | 'restored' | 'deleted' | 'expired';
  kind: InstanceTrashEntry['kind'];
  id: string;
  label: string;
  trashId: string;
  by?: ContractsTypes.TrashBy;
}

export interface InstanceRunning {
  module: ModuleLoaded;
  context: InstanceContext;
  bots: Record<string, ContractsTypes.BotSettings>;
}

export interface InstanceProblem {
  instanceId: string;
  module: string;
  label: string;
  reason: string;
  isOff?: boolean;
}

export interface InstanceSleeping {
  instanceId: string;
  module: string;
  label: string;
}

export interface InstanceState {
  config: Config;
  running: InstanceRunning[];
  problems: InstanceProblem[];
}

export interface InstanceServiceDeps {
  dataDir: string;
  modules: ModuleRegistry;
  broken: ModuleBroken;
  off: Set<string>;
  configs: ConfigService;
  secrets: SecretService;
  state: InstanceState;
  account: (params: InstanceAccountTarget) => Promise<InstanceAccount | null>;
  onWrote: (instanceId: string, changes: ContractsTypes.CardChange[]) => void;
  onRefresh: (instanceId: string) => Promise<ContractsTypes.CardState | null>;
}

export interface InstanceAddParams {
  module: string;
  label?: string;
}

export interface InstanceAdoptParams {
  space: ConfigInstance;
  dir: string;
}

export interface InstanceTargetParams {
  instanceId: string;
}

export interface InstancePlaceParams extends InstanceTargetParams {
  place: ContractsTypes.InstancePlace;
}

export interface InstanceFolderParams extends InstanceTargetParams {
  folder: string | null;
}

export interface InstancePeekParams extends InstanceTargetParams {
  peek?: ContractsTypes.InstancePeek | null;
  isPeekOn?: boolean;
}

export interface InstanceEnableParams extends InstanceTargetParams {
  enabled: boolean;
}

export interface InstanceUpdateParams extends InstanceTargetParams {
  change: (instance: ConfigInstance) => ConfigInstance;
}

export interface InstanceBotParams extends InstanceTargetParams {
  botId: string;
}

export interface InstanceMcpShareParams extends InstanceBotParams {
  name: string;
  isForAll: boolean;
  before: string[];
}

export type InstanceBotClose = () => Promise<void>;

export interface InstanceRemoveParams extends InstanceTargetParams {
  by: ContractsTypes.TrashBy;
}

export interface InstanceBotRemoveParams extends InstanceBotParams {
  close: InstanceBotClose;
  by: ContractsTypes.TrashBy;
}

export interface InstanceBot {
  id: string;
  values: ContractsTypes.BotSettings;
}

export interface InstanceBotFound {
  running: InstanceRunning;
  bot: InstanceBot;
}

export interface InstanceBotSetParams extends InstanceBotParams {
  values: ContractsTypes.BotSettings;
}

export interface InstanceBotCreateParams extends InstanceTargetParams {
  values: ContractsTypes.BotSettings;
}

export interface InstanceSecret {
  name: string;
  hosts: string[];
  instanceId: string;
  key: string;
  scope: 'space' | 'bot';
  qualified: string;
}

export interface InstanceSecretSave extends InstanceBotParams {
  name: string;
  hosts: string[];
  value: string;
  scope: 'space' | 'bot';
}

export interface InstanceSecretTarget extends InstanceBotParams {
  name: string;
}

export interface InstanceModuleExample {
  id: string;
  on: boolean;
}

export const instanceFolderValue = z.string().min(1);

export interface InstanceAccountTarget {
  id: string;
}

export interface InstanceAccountParams extends InstanceAccountTarget {
  instanceId: string;
}

export const instanceAccountValues = z.record(z.string(), z.json()).catch({});

export const instanceAccountList = z.array(z.string()).catch([]);

export interface InstanceAccountUseParams extends InstanceAccountParams {
  connector: string;
}

export const instanceSpaceRefreshInput = z.object({
  spaceId: z.string().min(1).max(128).describe('The space to read again: your own space or one you look after.'),
}).strict();
