import type { ConfigArchive, ConfigCopyManifest, ConfigInstance } from './config.types';
import type { InstanceAdoptParams } from './instance.types';
import type { ModuleRegistry } from './module.types';
import type * as ContractsTypes from '@miolo/contracts';

export interface ArchivePlansRestore extends ContractsTypes.BotTarget {
  plans: ContractsTypes.TodoPlans;
}

export interface ArchiveServiceDeps {
  dataDir: string;
  version: string;
  saveDir: () => string;
  showFile: (path: string) => void;
  space: (instanceId: string) => ConfigInstance;
  modules: () => ModuleRegistry;
  addProblem: (moduleId: string) => string | null;
  adopt: (params: InstanceAdoptParams) => string;
  plans: (target: ContractsTypes.BotTarget) => Promise<ContractsTypes.TodoPlans>;
  restorePlans: (params: ArchivePlansRestore) => Promise<void>;
  isUsed: () => boolean;
  secretTargets: () => ArchiveSecretTarget[];
  secretGet: (target: ArchiveSecretTarget) => Promise<string | null>;
  secretSet: (target: ArchiveSecretTarget, value: string | null) => Promise<void>;
  restart: () => void;
}

export interface ArchiveRead {
  manifest: ConfigArchive;
  files: Map<string, Blob>;
}

export interface ArchiveEntries {
  entries: Record<string, Uint8Array>;
  leftOut: string[];
}

export interface ArchiveWalk {
  chats: boolean;
  leftOut: string[];
  isKept?: (parts: string[]) => boolean;
  rebuilt?: string[];
}

export interface ArchiveSecretTarget {
  instanceId: string;
  key: string;
}

export interface ArchiveCopyParams {
  folder: string;
  keys?: string;
  scheduledBy?: string;
}

export interface ArchiveCopyGuard {
  isBusy: boolean;
}

export type ArchiveCopyWork<T> = () => Promise<T>;

export interface ArchiveCopyMade {
  path: string;
  files: number;
  bytes: number;
  leftOut: string[];
}

export type ArchiveCopied = ConfigCopyManifest['files'];
