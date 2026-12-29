import { BOT_NO_SPACE } from '@miolo/contracts';
import { existsSync, realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type * as BotTypes from '../../types/bot.types';

const isFoldingCase = process.platform === 'win32' || process.platform === 'darwin';

function botGuardTarget(path: string, cwd: string): string {
  const spaced = path.replace(/[\u00A0\u2000-\u200A\u202F\u205F\u3000]/gu, ' ');
  const plain = spaced.startsWith('@') ? spaced.slice(1) : spaced;

  const local = (() => {
    if (plain === '~' || plain.startsWith('~/') || plain.startsWith('~\\')) {
      return join(homedir(), plain.slice(1));
    }

    try {
      return plain.startsWith('file://') ? fileURLToPath(plain) : plain;
    } catch {
      return plain;
    }
  })();

  return resolve(cwd, local);
}

function botGuardReal(path: string): string {
  const missing: string[] = [];
  let found = path;

  while (!existsSync(found) && dirname(found) !== found) {
    missing.unshift(basename(found));
    found = dirname(found);
  }

  try {
    return join(realpathSync.native(found), ...missing);
  } catch {
    return path;
  }
}

function botGuardInside(path: string, root: string): boolean {
  const [from, to] = isFoldingCase ? [root.toLowerCase(), path.toLowerCase()] : [root, path];
  const inside = relative(from, to);

  return !inside.startsWith('..') && !isAbsolute(inside);
}

export function botGuardRoot(botDir: string): string {
  const owner = dirname(dirname(botDir));

  if (basename(dirname(botDir)) !== 'bots') {
    return dirname(botDir);
  }

  return basename(dirname(owner)) === 'instances' ? dirname(dirname(owner)) : owner;
}

function botGuardKept(path: string): boolean {
  const parts = path.toLowerCase().split(/[\\/]/u).filter(Boolean);

  return parts.length === 0 || path === '.' || parts.includes('bots') || /^(?:miolo|(?:.*-)?providers|service|phone|accounts)\.json/u.test(parts[0] ?? '') || (parts[0] === 'instances' && parts.length <= 2)
    || (parts[0] === 'trash' && parts.length <= 3) || parts.slice(0, 3).some((part) => /[*?[{]/u.test(part));
}

export function botGuardProtected(target: Pick<BotTypes.BotTarget, 'dir' | 'instanceId' | 'spaces' | 'permission'>, path: string, cwd = target.dir): string | null {
  const root = botGuardReal(botGuardRoot(target.dir));
  const real = botGuardReal(botGuardTarget(path, cwd));

  if (!botGuardInside(real, root)) {
    return null;
  }

  const spaces = [target.instanceId, ...target.spaces.map(({ id }) => id)].filter((id) => id !== BOT_NO_SPACE);
  const own = botGuardReal(target.dir);

  const isFree = botGuardInside(real, own) || spaces.some((id) => {
    const space = join(root, 'instances', id);

    return botGuardInside(real, space) && !botGuardInside(real, join(space, 'bots'));
  });

  const inside = relative(root, real) || '.';

  return isFree || (target.permission === 'bypass' && !botGuardKept(inside)) ? null : inside;
}

function botGuardNamed(target: Pick<BotTypes.BotTarget, 'dir' | 'instanceId' | 'spaces' | 'permission'>, command: string): string | null {
  const text = command.replaceAll(/\$\{HOME\}/gu, '$HOME');
  const root = botGuardRoot(target.dir);
  const forms = [root, root.replace(homedir(), '~'), root.replace(homedir(), '$HOME')].flatMap((form) => [form, form.replaceAll(' ', '\\ ')]);

  const named = forms.flatMap((form) => text.split(form).slice(1).filter((rest) => /^(?:$|[\\/\s'"`;|&)])/u.test(rest)).map((rest) => join(root, (/^(?:[^\s'"`;|&)]|['"]+(?=[\w*?[./$-]))*/u.exec(rest)?.[0] ?? '').replaceAll(/['"]/gu, ''))));

  const found = named.map((path) => botGuardProtected(target, path)).find((path) => path !== null);

  if (found) {
    return found;
  }

  const alias = '/\u0001';
  const aliased = [...forms].sort((a, b) => b.length - a.length).reduce((left, form) => left.replaceAll(form, alias), text);
  let cwd = target.dir;

  for (const segment of aliased.split(/&&|\|\||[;|\r\n]/u)) {
    const words = segment.split(/[\s'"`()<>=]+/u).filter(Boolean).map((word) => word.replace(alias, root));
    const paths = words.filter((word) => /^[~.@]|[\\/]/u.test(word) && !word.startsWith('-'));
    const here = cwd;
    const hit = paths.map((path) => botGuardProtected(target, path, here)).find((path) => path !== null);

    if (hit) {
      return hit;
    }

    if (words[0] === 'cd') {
      cwd = botGuardTarget(words[1] ?? '~', cwd);
    }
  }

  return null;
}

export function botGuardShell(target: Pick<BotTypes.BotTarget, 'dir' | 'instanceId' | 'spaces' | 'permission'>, command: string): string | null {
  const named = botGuardNamed(target, command);

  if (named !== null || target.permission !== 'bypass') {
    return named;
  }

  const hidden = botGuardNamed({ ...target, permission: 'ask' }, command);
  const rest = command.replaceAll(target.dir, '').replaceAll(target.dir.replace(homedir(), '~'), '');
  const isBuilt = [rest, rest.replaceAll(/['"\\]/gu, '')].some((text) => /\.\.|miolo\.json|\bbots\b|dirname|\.parents?\b|pardir/iu.test(text));

  return hidden !== null && (/[$`]/u.test(hidden) || isBuilt) ? hidden : null;
}
