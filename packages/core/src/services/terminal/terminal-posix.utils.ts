import type * as TerminalTypes from '../../types/terminal.types';

export function terminalPosixSpawn({ folder, cols, rows, env, onData }: TerminalTypes.TerminalShellParams): TerminalTypes.TerminalShell {
  const shell = Bun.spawn([process.env.SHELL ?? '/bin/sh', '-l'], {
    cwd: folder,
    env,
    terminal: {
      cols,
      rows,
      data: (_terminal, chunk) => onData(chunk),
    },
  });

  return {
    pid: shell.pid,
    exited: shell.exited,
    write: (data) => {
      shell.terminal?.write(data);
    },
    resize: (nextCols, nextRows) => shell.terminal?.resize(nextCols, nextRows),
    kill: () => shell.kill(),
    hasChildren: () => Bun.spawnSync(['pgrep', '-P', String(shell.pid)], { stdout: 'ignore', stderr: 'ignore' }).exitCode === 0,
  };
}
