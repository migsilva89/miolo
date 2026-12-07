export type DownloadTarget = 'darwin-arm64' | 'darwin-x64' | 'win32-x64';

export interface DownloadFile {
  url: string;
  sha256: string;
  unpack: 'none' | 'gunzip' | 'tar';
}

export interface DownloadProgram {
  name: string;
  version: string;
  executable: string;
  files: Partial<Record<DownloadTarget, DownloadFile>>;
}

export type DownloadReady = { kind: 'ready'; path: string; isNew: boolean } | { kind: 'failed'; reason: string };
