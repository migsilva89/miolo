import { z } from 'zod';
import type * as ContractsTypes from '@miolo/contracts';
import type { SerializeAddon } from '@xterm/addon-serialize';
import type { Terminal } from '@xterm/headless';

export interface TerminalShell {
  pid: number;
  exited: Promise<number | null>;
  write: (data: string) => void;
  resize: (cols: number, rows: number) => void;
  kill: () => void;
  hasChildren: () => boolean;
}

export interface TerminalShellParams {
  folder: string;
  cols: number;
  rows: number;
  env: Record<string, string | undefined>;
  onData: (chunk: Uint8Array) => void;
}

export type TerminalListener = (frame: ContractsTypes.TerminalFrame) => void;

export interface TerminalSession {
  id: string;
  instanceId: string;
  title: string;
  isRunning: boolean;
  isByBot: boolean;
  shell: TerminalShell;
  exitCode: number | null;
  screen: Terminal;
  copy: SerializeAddon;
  decoder: TextDecoder;
  listeners: Set<TerminalListener>;
}

export interface TerminalServiceDeps {
  sessions: Map<string, TerminalSession>;
  folderOf: (instanceId: string) => string | null;
}

export interface TerminalToolsParams {
  instanceId: string;
}

export interface TerminalWatchParams extends ContractsTypes.TerminalTarget {
  signal?: AbortSignal;
}

export const terminalToolRunInput = z.object({ command: z.string().trim().min(1).describe('The command to type in Miolo\'s terminal, such as a login the owner must complete') }).strict();

export const terminalToolReadInput = z.object({ terminal: z.string().describe('The terminal id that terminal_run returned') }).strict();
