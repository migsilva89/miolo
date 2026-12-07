import { Errors } from '@miolo/errors';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename } from 'node:path';
import type * as TerminalTypes from '../../types/terminal.types';
import type { TerminalSummary } from '@miolo/contracts';

export function terminalFolder({ folderOf }: TerminalTypes.TerminalServiceDeps, instanceId: string): string {
  const folder = folderOf(instanceId);

  return folder !== null && existsSync(folder) ? folder : homedir();
}

export function terminalTitle(folder: string): string {
  return folder === homedir() ? '~' : basename(folder);
}

export function terminalFind({ sessions }: TerminalTypes.TerminalServiceDeps, terminalId: string): TerminalTypes.TerminalSession {
  const session = sessions.get(terminalId);

  if (!session) {
    throw new Errors.NOT_FOUND({ resource: 'terminal', resourceId: terminalId });
  }

  return session;
}

export function terminalClose(deps: TerminalTypes.TerminalServiceDeps, terminalId: string): void {
  const session = terminalFind(deps, terminalId);

  session.shell.kill();
  session.screen.dispose();
  deps.sessions.delete(terminalId);
}

export function terminalSummaryOf(session: TerminalTypes.TerminalSession): TerminalSummary {
  return {
    id: session.id,
    instanceId: session.instanceId,
    title: session.title,
    isRunning: session.isRunning,
    isBusy: session.isRunning && session.shell.hasChildren(),
    isByBot: session.isByBot,
  };
}
