import { terminalActionOpen } from './terminal-action.open';
import { terminalQueryTools } from './terminal-query.tools';
import { terminalQueryWatch } from './terminal-query.watch';
import { terminalClose, terminalFind, terminalSummaryOf } from './terminal.utils';
import type * as TerminalTypes from '../../types/terminal.types';
import type * as ContractsTypes from '@miolo/contracts';

export function makeTerminalService({ folderOf }: Pick<TerminalTypes.TerminalServiceDeps, 'folderOf'>) {
  const deps: TerminalTypes.TerminalServiceDeps = { sessions: new Map(), folderOf };

  return {
    actions: {
      open: (input: ContractsTypes.TerminalOpenInput) => terminalActionOpen(deps, input),
      write: ({ terminalId, data }: ContractsTypes.TerminalWriteInput) => {
        terminalFind(deps, terminalId).shell.write(data);
      },
      resize: ({ terminalId, cols, rows }: ContractsTypes.TerminalResizeInput) => {
        const session = terminalFind(deps, terminalId);

        session.shell.resize(cols, rows);
        session.screen.resize(cols, rows);
      },
      close: ({ terminalId }: ContractsTypes.TerminalTarget) => terminalClose(deps, terminalId),
      closeSpace: (instanceId: string) => {
        [...deps.sessions.values()].filter((session) => session.instanceId === instanceId).forEach((session) => terminalClose(deps, session.id));
      },
    },
    queries: {
      list: ({ instanceId }: ContractsTypes.InstanceTarget) => [...deps.sessions.values()]
        .filter((session) => session.instanceId === instanceId)
        .map(terminalSummaryOf),
      tools: (params: TerminalTypes.TerminalToolsParams) => terminalQueryTools(deps, params),
      watch: (params: TerminalTypes.TerminalWatchParams) => terminalQueryWatch(deps, params),
    },
  };
}

export type TerminalService = ReturnType<typeof makeTerminalService>;
