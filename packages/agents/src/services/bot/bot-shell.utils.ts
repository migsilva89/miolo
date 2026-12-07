import { NodeExecutionEnv } from '@earendil-works/pi-durable/env/node';
import { createBashTool, createPowerShellTool } from '@earendil-works/pi-durable/tools';
import { Errors } from '@miolo/errors';
import { botCommandArgs } from '../../types/bot.types';
import { BOT_POWERSHELL_ARGS, BOT_POWERSHELL_NO_BASH, BOT_POWERSHELL_PRELUDE, BOT_SHELL_LEFTOVERS, BOT_SHELL_SLEEP, BOT_SHELL_SLEEP_MAX_S, BOT_SHELL_TIMED_OUT, BOT_SHELL_TIMEOUT_S } from './bot.constants';
import type { Context } from '@earendil-works/chord/context';
import type { ShellExecOptions } from '@earendil-works/pi-durable/env';
import type { BashToolOptions } from '@earendil-works/pi-durable/tools';

export class BotShellEnv extends NodeExecutionEnv {
  override async exec(command: string | readonly string[], options: ShellExecOptions | undefined, context: Context) {
    if (process.platform !== 'win32' || Array.isArray(command)) {
      return super.exec(command, options, context);
    }

    const script = [...BOT_POWERSHELL_ARGS, [BOT_POWERSHELL_PRELUDE, command].flat().join('\n')];
    const pwsh = await super.exec(['pwsh', ...script], options, context);

    return pwsh.ok || pwsh.error.code !== 'spawn_error' ? pwsh : super.exec(['powershell', ...script], options, context);
  }
}

function botShellLongSleep(command: string): number | null {
  const longest = Math.max(0, ...[...command.matchAll(BOT_SHELL_SLEEP)].map((found) => Number(found[1])));

  return longest > BOT_SHELL_SLEEP_MAX_S ? longest : null;
}

export function botShellTool(options: BashToolOptions) {
  const shellOptions = { ...options };

  if (process.platform !== 'win32') {
    shellOptions.commandPrefix = [BOT_SHELL_LEFTOVERS, options.commandPrefix].filter((part) => part !== undefined).join('\n');
  }

  const created = createBashTool(shellOptions);

  const bash: typeof created = {
    ...created,
    execute: async (args, api, context) => {
      const { command, timeout } = botCommandArgs.parse(args);
      const seconds = botShellLongSleep(command);

      if (seconds !== null) {
        throw new Errors.CONFLICT({ internal: `Refused: a ${seconds}-second sleep leaves the owner watching "Working" with no news. Check what you wait for every few seconds with a limit instead (a loop of a short check and sleep 2).` });
      }

      const hasTimeout = timeout !== undefined;

      try {
        return await created.execute(hasTimeout ? args : { ...args, timeout: BOT_SHELL_TIMEOUT_S }, api, context);
      } catch (error) {
        if (!hasTimeout && error instanceof Error && error.message.startsWith('Command timed out')) {
          throw new Errors.CONFLICT({ internal: BOT_SHELL_TIMED_OUT });
        }

        throw error;
      }
    },
  };

  if (process.platform !== 'win32') {
    return bash;
  }

  const powershell = createPowerShellTool(options);

  return { ...bash, name: powershell.name, description: `${powershell.description} ${BOT_POWERSHELL_NO_BASH}`, parameters: powershell.parameters };
}
