import { SerializeAddon } from '@xterm/addon-serialize';
import { Terminal } from '@xterm/headless';
import { randomUUID } from 'node:crypto';
import { terminalPosixSpawn } from './terminal-posix.utils';
import { terminalWindowsSpawn } from './terminal-windows.utils';
import { TERMINAL_SCROLLBACK } from './terminal.constants';
import { terminalFolder, terminalSummaryOf, terminalTitle } from './terminal.utils';
import type * as TerminalTypes from '../../types/terminal.types';
import type { TerminalOpenInput, TerminalSummary } from '@miolo/contracts';

export function terminalActionOpen(deps: TerminalTypes.TerminalServiceDeps, { instanceId, cols, rows }: TerminalOpenInput): TerminalSummary {
  const folder = terminalFolder(deps, instanceId);

  const screen = new Terminal({
    cols,
    rows,
    scrollback: TERMINAL_SCROLLBACK,
    allowProposedApi: true,
  });

  const copy = new SerializeAddon();
  const listeners = new Set<TerminalTypes.TerminalListener>();
  const decoder = new TextDecoder();
  const id = randomUUID();

  screen.loadAddon(copy);

  const spawn = process.platform === 'win32' ? terminalWindowsSpawn : terminalPosixSpawn;

  const shell = spawn({
    folder,
    cols,
    rows,
    env: {
      ...process.env,
      TERM: 'xterm-256color',
      COLORTERM: 'truecolor',
      MIOLO_SPACE: instanceId,
    },
    onData: (chunk) => {
      const text = decoder.decode(chunk, { stream: true });

      screen.write(text);
      listeners.forEach((listener) => listener({ kind: 'output', data: text }));
    },
  });

  const session: TerminalTypes.TerminalSession = {
    id,
    instanceId,
    title: terminalTitle(folder),
    isRunning: true,
    isByBot: false,
    shell,
    exitCode: null,
    screen,
    copy,
    decoder,
    listeners,
  };

  deps.sessions.set(id, session);

  void shell.exited.then((code) => {
    session.isRunning = false;
    session.exitCode = code;
    listeners.forEach((listener) => listener({ kind: 'exit', code }));
  });

  return terminalSummaryOf(session);
}
