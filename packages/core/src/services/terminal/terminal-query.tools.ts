import { isAppError } from '@miolo/errors';
import { terminalToolReadInput, terminalToolRunInput } from '../../types/terminal.types';
import { terminalActionOpen } from './terminal-action.open';
import { TERMINAL_TOOL_LINES, TERMINAL_TOOL_READY, TERMINAL_TOOL_SETTLE_MS } from './terminal.constants';
import { terminalClose, terminalFind } from './terminal.utils';
import type * as TerminalTypes from '../../types/terminal.types';
import type { BotTool } from '@miolo/agents';

export function terminalQueryTools(deps: TerminalTypes.TerminalServiceDeps, { instanceId }: TerminalTypes.TerminalToolsParams): BotTool[] {
  const terminalToolScreen = (session: TerminalTypes.TerminalSession): string => {
    const buffer = session.screen.buffer.active;
    const lines = Array.from({ length: buffer.length }, (_, index) => buffer.getLine(index)?.translateToString(true) ?? '');

    while (lines.length > 0 && !lines.at(-1)?.trim()) {
      lines.pop();
    }

    return lines.slice(-TERMINAL_TOOL_LINES).join('\n');
  };

  const terminalToolReady = async (session: TerminalTypes.TerminalSession, deadline: number, seen = ''): Promise<void> => {
    await Bun.sleep(TERMINAL_TOOL_READY.quietMs);

    const screen = terminalToolScreen(session);

    if (Date.now() >= deadline || (screen !== '' && screen === seen)) {
      return;
    }

    await terminalToolReady(session, deadline, screen);
  };

  const { $schema: _runDialect, ...runParameters } = terminalToolRunInput.toJSONSchema({ io: 'input' });
  const { $schema: _readDialect, ...readParameters } = terminalToolReadInput.toJSONSchema({ io: 'input' });

  return [
    {
      name: 'terminal_run',
      description: 'Open a new terminal in Miolo\'s window, in your space, and type a command there, so the owner sees it and can answer what it asks (a login, a confirmation). Only when the owner asked to see a command, or it needs the owner to type into it (a password, a code, a yes); the owner is asked first. A login that only prints a link runs in the background, with the link opened in the Web pane. Run every other command with your shell tool (bash, or powershell on Windows), in the background. Returns the terminal id; read it later with terminal_read.',
      parameters: runParameters,
      writes: true,
      isOwn: false,
      ask: (args) => `Open Miolo's terminal to run this? ${terminalToolRunInput.parse(args).command}`,
      run: async (args) => {
        const { command } = terminalToolRunInput.parse(args);

        const opened = terminalActionOpen(deps, {
          instanceId,
          cols: 100,
          rows: 30,
        });

        const session = terminalFind(deps, opened.id);

        session.isByBot = true;
        await Bun.sleep(TERMINAL_TOOL_SETTLE_MS);
        await terminalToolReady(session, Date.now() + TERMINAL_TOOL_READY.maxMs);
        session.shell.write(`${command}\r`);

        return JSON.stringify({ terminal: opened.id, note: 'It runs in the terminal of this space in Miolo\'s window (the terminal button in the window\'s bar). Tell the owner to open it if it needs them. Close it with terminal_close once you have read what you need.' });
      },
    },
    {
      name: 'terminal_read',
      description: 'Read the last lines of a terminal you opened with terminal_run, to see whether its command finished and what it printed.',
      parameters: readParameters,
      writes: false,
      isOwn: true,
      ask: () => '',
      run: async (args) => {
        try {
          const session = terminalFind(deps, terminalToolReadInput.parse(args).terminal);

          if (session.instanceId !== instanceId) {
            return 'Refused: that terminal belongs to another space.';
          }

          return `${session.isRunning ? 'Still open' : `Closed (exit code ${session.exitCode ?? '?'})`}:\n${terminalToolScreen(session)}`;
        } catch (error) {
          if (isAppError(error)) {
            return 'Refused: that terminal is closed or was never opened.';
          }

          throw error;
        }
      },
    },
    {
      name: 'terminal_close',
      description: 'Close a terminal you opened with terminal_run, once its command finished and you read what you need, so it does not stay open in the owner\'s window.',
      parameters: readParameters,
      writes: true,
      isOwn: true,
      ask: () => '',
      run: async (args) => {
        const session = deps.sessions.get(terminalToolReadInput.parse(args).terminal);

        if (!session || session.instanceId !== instanceId || !session.isByBot) {
          return 'Refused: you can only close a terminal you opened in this space.';
        }

        terminalClose(deps, session.id);

        return 'Closed.';
      },
    },
  ];
}
