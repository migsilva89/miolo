import { homedir } from 'node:os';
import { isAbsolute, relative, resolve } from 'node:path';
import { botGuardRoot } from './bot-guard.utils';
import { BOT_BASH_READ, BOT_BASH_RISKY, BOT_BASH_RUNS, BOT_BASH_SYSTEM, BOT_BASH_UNSAFE_FLAGS, BOT_POWERSHELL_RUNS } from './bot.constants';
import type * as BotTypes from '../../types/bot.types';

function botBashInside(path: string, root: string, cwd: string): boolean {
  const expanded = path.startsWith('~') ? `${homedir()}${path.slice(1)}` : path;
  const inside = relative(root, resolve(cwd, expanded));

  return !inside.startsWith('..') && !isAbsolute(inside);
}

function botBashWords(segment: string): string[] {
  const words = segment.trim().replaceAll('\\ ', '\u0000').split(/\s+/u).filter(Boolean).map((word) => word.replaceAll('\u0000', ' ').replace(/^(['"])(.*)\1$/u, '$2'));

  return words.filter((word) => !/^[A-Za-z_][A-Za-z0-9_]*=/u.test(word));
}

function botBashIsPath(word: string): boolean {
  return !word.startsWith('-') && (/^[~.]/u.test(word) || /[\\/]/u.test(word) || /^[A-Za-z]:/u.test(word));
}

export function botBashKind({ command, botDir }: { command: string; botDir: string }): BotTypes.BotBashKind {
  if (BOT_BASH_SYSTEM.test(command)) {
    return 'system';
  }

  if (BOT_BASH_RISKY.test(command)) {
    return 'risky';
  }

  const quiet = command.replaceAll(/\s2>\s*\/dev\/null/gu, '');

  if (BOT_BASH_RUNS.test(quiet) || (process.platform === 'win32' && BOT_POWERSHELL_RUNS.test(quiet))) {
    return 'normal';
  }

  const root = botGuardRoot(botDir);
  const segments = quiet.split(/&&|\|\||[;|\r\n]/u).filter((segment) => segment.trim()).map(botBashWords);
  let cwd = botDir;

  for (const [program = '', ...args] of segments) {
    const name = program.split(/[\\/]/u).at(-1)?.toLowerCase() ?? '';
    const paths = args.filter(botBashIsPath);
    const here = cwd;

    const isUnsafe = args.some((arg) => BOT_BASH_UNSAFE_FLAGS.test(arg));

    if ((name !== 'cd' && !BOT_BASH_READ.has(name)) || isUnsafe || !paths.every((path) => botBashInside(path, root, here))) {
      return 'normal';
    }

    if (name === 'cd') {
      const target = paths[0] ?? '~';

      cwd = resolve(cwd, target.startsWith('~') ? `${homedir()}${target.slice(1)}` : target);
    }
  }

  return segments.length > 0 ? 'read' : 'normal';
}
