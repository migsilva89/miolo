import type * as ContractsTypes from '@miolo/contracts';

export interface SystemStorageSpace {
  instanceId: string;
  dir: string;
  bots: { id: string; name: string }[];
}

export interface SystemStorageFile {
  instanceId: string;
  fileId: string;
  name: string;
  botName: string;
  size: number;
}

export interface SystemServiceDeps {
  dataDir: string;
  version: string;
  entry: string;
  modules: () => string[];
  browserHome: () => string | null;
  setBrowserHome: (url: string) => void;
  notices: () => ContractsTypes.SystemNotices;
  setNotices: (notices: ContractsTypes.SystemNotices) => void;
  dock: () => ContractsTypes.DockSettings;
  setDock: (change: ContractsTypes.DockChange) => void;
  quickNote: () => ContractsTypes.NoteQuickSettings;
  setQuickNote: (change: ContractsTypes.NoteQuickChange) => void;
  customModules: () => { saved: boolean; running: boolean };
  setCustomModules: (on: boolean) => Promise<void>;
  storageSpaces: () => SystemStorageSpace[];
  storageFiles: (instanceId: string) => SystemStorageFile[];
  storageArtifactsBy: (instanceId: string, botName: string) => number;
}
