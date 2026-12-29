import { homedir } from 'node:os';
import { isAbsolute, relative, resolve } from 'node:path';
import { match } from 'ts-pattern';
import { botBashParse } from './bot-bash-parse.utils';
import {
  BOT_BASH_FLAGS, BOT_BASH_GLOBS, BOT_BASH_JQ_ASIDE, BOT_BASH_LISTS, BOT_BASH_OPEN, BOT_BASH_OPEN_OTHER, BOT_BASH_PRINTS, BOT_BASH_SEARCHES,
  BOT_BASH_SED_PRINT, BOT_BASH_WRITERS,
} from './bot-bash.constants';
import { botGuardRoot } from './bot-guard.utils';
import { BOT_BASH_READ, BOT_BASH_RISKY, BOT_BASH_RUNS, BOT_BASH_SYSTEM, BOT_BASH_UNSAFE_FLAGS, BOT_POWERSHELL_RUNS } from './bot.constants';
import type * as BotTypes from '../../types/bot.types';

const isWindows = process.platform === 'win32';

function botBashExpand(path: string): string {
  return path.startsWith('~') ? `${homedir()}${path.slice(1)}` : path;
}

function botBashInside(path: string, root: string, cwd: string): boolean {
  const inside = relative(root, resolve(cwd, botBashExpand(path)));

  return !inside.startsWith('..') && !isAbsolute(inside);
}

function botBashWords(segment: string): string[] {
  const words = segment.trim().replaceAll('\\ ', '\u0000').split(/\s+/u).filter(Boolean).map((word) => word.replaceAll('\u0000', ' ').replace(/^(['"])(.*)\1$/u, '$2'));

  return words.filter((word) => !/^[A-Za-z_][A-Za-z0-9_]*=/u.test(word));
}

function botBashIsPath(word: string): boolean {
  return !word.startsWith('-') && (/^[~.]/u.test(word) || /[\\/]/u.test(word) || /^[A-Za-z]:/u.test(word));
}

function botBashName(program: string): string {
  return program.split(/[\\/]/u).at(-1)?.toLowerCase() ?? '';
}

function botBashPowershellReads(command: string, botDir: string): boolean {
  const quiet = command.replaceAll(/\s2>\s*\/dev\/null/gu, '');

  if (BOT_BASH_RUNS.test(quiet) || BOT_POWERSHELL_RUNS.test(quiet)) {
    return false;
  }

  const root = botGuardRoot(botDir);
  const segments = quiet.split(/&&|\|\||[;|\r\n]/u).filter((segment) => segment.trim()).map(botBashWords);
  let cwd = botDir;

  for (const [program = '', ...args] of segments) {
    const name = botBashName(program);
    const paths = args.filter(botBashIsPath);
    const here = cwd;

    if ((name !== 'cd' && !BOT_BASH_READ.has(name)) || args.some((arg) => BOT_BASH_UNSAFE_FLAGS.test(arg)) || !paths.every((path) => botBashInside(path, root, here))) {
      return false;
    }

    if (name === 'cd') {
      cwd = resolve(cwd, botBashExpand(paths[0] ?? '~'));
    }
  }

  return segments.length > 0;
}

function botBashTakes(flag: string): RegExp | null {
  return match(flag)
    .when((value) => /^-[A-Za-z]*[egtT]$/u.test(value), () => /^/u)
    .when((value) => /^-[A-Za-z]*[ABCmj]$/u.test(value), () => /^\d+$/u)
    .otherwise(() => null);
}

function botBashFiles(name: string, args: BotTypes.BotBashWord[]): BotTypes.BotBashWord[] {
  if (BOT_BASH_PRINTS.has(name)) {
    return args.filter(({ isGlob }) => isGlob);
  }

  if (!BOT_BASH_SEARCHES.has(name)) {
    return args;
  }

  const kept: BotTypes.BotBashWord[] = [];
  let isGiven = false;
  let takes: RegExp | null = null;

  for (const word of args) {
    const isTaken = takes?.test(word.value) === true;
    const flag: string = !isTaken && word.value.startsWith('-') ? word.value : '';

    if (!isTaken) {
      kept.push(word);
    }

    isGiven ||= /^-[A-Za-z]*e$|^--files$/u.test(flag);
    takes = botBashTakes(flag);
  }

  const pattern = isGiven ? undefined : kept.find(({ value }) => !value.startsWith('-'));

  return kept.filter((word) => word !== pattern);
}

function botBashSafe(name: string, args: BotTypes.BotBashWord[]): boolean {
  const flags = BOT_BASH_FLAGS.get(name);
  const operands = args.filter(({ value }) => !value.startsWith('-'));

  if (!flags || args.some(({ value, isDynamic, isQuoted }) => isDynamic || (value.startsWith('-') && !flags.test(value)) || (!isQuoted && /^~[^/]/u.test(value)))) {
    return false;
  }

  const files = new Set(botBashFiles(name, args));

  if (args.some((word) => word.isGlob && (!files.has(word) || /(?:^|\/)\.[^/]*[*?[]/u.test(word.value)))) {
    return false;
  }

  if (!BOT_BASH_GLOBS.has(name) && operands.some(({ value, isGlob }) => isGlob && /^[*?[]/u.test(value))) {
    return false;
  }

  return match(name)
    .with('sed', () => args.length > operands.length && BOT_BASH_SED_PRINT.test(operands[0]?.value ?? ''))
    .with('jq', () => !args.some(({ value }) => BOT_BASH_JQ_ASIDE.test(value)))
    .with('uniq', () => operands.length === 0 || (operands.length === 1 && !operands[0]?.isGlob))
    .otherwise(() => true);
}

function botBashPaths(name: string, args: BotTypes.BotBashWord[]): string[] {
  const script = name === 'sed' ? args.find(({ value }) => !value.startsWith('-')) : undefined;
  const words = botBashFiles(name, args).filter((word) => word !== script && !word.value.startsWith('-')).map(({ value }) => value);
  const isDeep = name === 'rg' || (BOT_BASH_SEARCHES.has(name) && args.some(({ value }) => /^-[A-Za-z]*[rR]|^--recursive$/u.test(value)));

  return isDeep && words.length === 0 ? ['.'] : words;
}

function botBashInsideRoot(name: string, path: string, root: string, cwd: string): boolean {
  const full = resolve(cwd, botBashExpand(path));
  const isKeys = !BOT_BASH_LISTS.has(name) && (full === root || /[*?[]/u.test(relative(root, full).split(/[\\/]/u)[0] ?? ''));

  return botBashInside(path, root, cwd) && !isKeys;
}

function botBashReads(steps: BotTypes.BotBashStep[], botDir: string): boolean {
  const root = botGuardRoot(botDir);
  const places = [botDir];

  const isRead = steps.every(({ words, isPlain }) => {
    const program = words.at(0);
    const args = words.slice(1);

    if (!program || !isPlain || program.isDynamic || !/^(?:\/(?:usr\/)?bin\/)?[\w.-]+$/u.test(program.value)) {
      return false;
    }

    const name = botBashName(program.value);
    const paths = botBashPaths(name, args);

    if (!botBashSafe(name, args) || !places.every((place) => paths.every((path) => botBashInsideRoot(name, path, root, place)))) {
      return false;
    }

    if (name === 'cd') {
      const target = paths[0] ?? '~';

      if (!places.every((place) => botBashInside(target, root, place))) {
        return false;
      }

      places.push(...places.map((place) => resolve(place, botBashExpand(target))));
    }

    return places.length <= 16;
  });

  return isRead && steps.length > 0;
}

function botBashShared(path: string, root: string, cwd: string): boolean {
  const full = resolve(cwd, botBashExpand(path));
  const glob = full.split('/').findIndex((part) => /[*?[]/u.test(part));
  const fixed = glob === -1 ? full : full.split('/').slice(0, glob).join('/') || '/';
  const isLibrary = botBashInside(fixed, resolve(homedir(), 'Library'), cwd) && !botBashInside(fixed, root, cwd);

  return isLibrary || botBashInside(homedir(), fixed, cwd) || botBashInside(root, fixed, cwd) || full.split('/').some((part) => part.startsWith('.'));
}

function botBashText(command: string, botDir: string): string {
  const steps = botBashParse(command, homedir())?.steps;
  const root = botGuardRoot(botDir);
  let cwd = botDir;

  const isOrdinary = steps?.every(({ words }) => {
    const shown = words.filter(({ isTarget }) => !isTarget);
    const name = shown.at(0)?.value ?? '';
    const args = shown.slice(1);
    const isWriter = BOT_BASH_WRITERS.has(name);
    const written = words.filter((word) => word.isTarget || (isWriter && word !== shown.at(0) && !word.value.startsWith('-')));
    const paths = isWriter ? [] : botBashPaths(name, args);
    const here = cwd;

    if (written.some(({ isDynamic }) => isDynamic) || [...paths, ...written.map(({ value }) => value)].some((path) => botBashShared(path, root, here))) {
      return false;
    }

    if (isWriter) {
      return true;
    }

    if (!botBashSafe(name, args)) {
      return false;
    }

    if (name === 'cd') {
      cwd = resolve(cwd, botBashExpand(paths[0] ?? '~'));
    }

    return true;
  });

  if (!steps || !isOrdinary) {
    return command;
  }

  return steps.map(({ words }) => {
    const files = new Set(botBashFiles(words.at(0)?.value ?? '', words.slice(1)));

    return words.filter((word, index) => index === 0 || files.has(word) || word.isTarget).map(({ value }) => value).join(' ');
  }).join('\n');
}

function botBashOpens(text: string): boolean {
  return [...text.matchAll(BOT_BASH_OPEN)].some(({ 0: found, index }) => !/^[ \t]/u.test(found) || !BOT_BASH_OPEN_OTHER.test(text.slice(Math.max(0, index - 200), index)));
}

export function botBashKind({ command, botDir }: { command: string; botDir: string }): BotTypes.BotBashKind {
  if (BOT_BASH_SYSTEM.test(command)) {
    return 'system';
  }

  const text = isWindows ? command : botBashText(command, botDir);

  if (BOT_BASH_RISKY.test(`${text} `) || botBashOpens(text)) {
    return 'risky';
  }

  if (isWindows) {
    return botBashPowershellReads(command, botDir) ? 'read' : 'normal';
  }

  const parsed = botBashParse(command, homedir());

  return parsed && !parsed.hasText && botBashReads(parsed.steps, botDir) ? 'read' : 'normal';
}
