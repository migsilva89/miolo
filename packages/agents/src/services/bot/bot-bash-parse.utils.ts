import type * as BotTypes from '../../types/bot.types';

const BASH_HEREDOC = /^<<(-?)[ \t]*(['"])([A-Za-z_]\w*)\2(?=[\s;|&>)]|$)/u;

const BASH_QUIET = /(?:^|\s)(?:(?:[12]|&)?>\s*\/dev\/null|2>&1)(?=\s|[;|&)]|$)/gu;

const BASH_BINDS = /^([A-Za-z_]\w*)=/u;

const BASH_NAMES_KEPT = /^(?:_|PATH|IFS|HOME|PWD|OLDPWD|CDPATH|ENV|TMPDIR|SHELLOPTS|POSIXLY_CORRECT|(?:BASH|LD_|DYLD_|LC_|LANG|GREP|RIPGREP|MAGIC).*)$/u;

function botBashParseText(text: string, from: number, ends: { word: string; hasTabs: boolean }[]): number | null {
  let at = from;

  for (const { word, hasTabs } of ends) {
    const lines = text.slice(at).split('\n');
    const last = lines.findIndex((line) => (hasTabs ? line.replace(/^\t+/u, '') : line) === word);

    if (last === -1) {
      return null;
    }

    at += lines.slice(0, last + 1).join('\n').length + 1;
  }

  return at;
}

function botBashParseVar(text: string, at: number, quote: '"' | null, vars: Map<string, string>): { value: string; size: number; isDynamic: boolean } | null {
  const rest = text.slice(at);
  const name = /^\$(?:([A-Za-z_]\w*)|\{([A-Za-z_]\w*)\})/u.exec(rest);

  if (!name) {
    const isExpansion = quote === null ? /^\$[({['"]/u.test(rest) : /^\$[({[]/u.test(rest);

    return isExpansion ? null : { value: '$', size: 1, isDynamic: /^\$[\w@*#!-]/u.test(rest) };
  }

  const known = vars.get(name[0].replaceAll(/[${}]/gu, ''));

  return { value: known ?? name[0], size: name[0].length, isDynamic: known === undefined || (quote === null && /[\s*?[]/u.test(known)) };
}

function botBashParseWord(text: string, start: number, vars: Map<string, string>): { word: BotTypes.BotBashWord; end: number } | null {
  let at = start;
  let value = '';
  let isDynamic = false;
  let isQuoted = false;
  let isGlob = false;
  let quote: '"' | null = null;

  while (at < text.length) {
    const char = text.charAt(at);

    if (quote === null && /[\s;|&<>]/u.test(char)) {
      break;
    }

    if (char === '`' || (quote === null && /[(){}]/u.test(char)) || (quote === null && value === '' && !isQuoted && char === '#')) {
      return null;
    }

    if (char === '"') {
      quote = quote === null ? '"' : null;
      isQuoted = true;
      at += 1;
    } else if (char === '\'' && quote === null) {
      const end = text.indexOf('\'', at + 1);

      if (end === -1) {
        return null;
      }

      value += text.slice(at + 1, end);
      isQuoted = true;
      at = end + 1;
    } else if (char === '\\') {
      const next = text.charAt(at + 1);
      const isKept = quote !== null && !/["\\$`]/u.test(next);

      value += next === '\n' ? '' : `${isKept ? '\\' : ''}${next}`;
      at += 2;
    } else if (char === '$') {
      const read = botBashParseVar(text, at, quote, vars);

      if (!read) {
        return null;
      }

      value += read.value;
      isDynamic ||= read.isDynamic;
      at += read.size;
    } else {
      value += char;
      isGlob ||= quote === null && /[*?[]/u.test(char);
      at += 1;
    }
  }

  return quote === null ? { word: { value, isDynamic, isQuoted, isGlob, isTarget: false }, end: at } : null;
}

export function botBashParse(command: string, home: string): { steps: BotTypes.BotBashStep[]; hasText: boolean } | null {
  const text = command.replaceAll(BASH_QUIET, (quiet) => quiet.replaceAll(/[^\n]/gu, ' '));
  const vars = new Map([['HOME', home]]);
  const steps: BotTypes.BotBashStep[] = [];
  let step: BotTypes.BotBashStep = { words: [], isPlain: true };
  let at = 0;
  let before = '';
  let isTarget = false;
  let hasText = false;
  let ends: { word: string; hasTabs: boolean }[] = [];

  const botBashParseClose = (after: string) => {
    const isAlone = !['&&', '||', '|'].includes(before) && after !== '|';
    const isBinding = isAlone && step.words.length === 1 && step.words.every(({ value, isDynamic }) => BASH_BINDS.test(value) && !isDynamic);

    if (isBinding && step.isPlain && step.words.every(({ value }) => !BASH_NAMES_KEPT.test(BASH_BINDS.exec(value)?.[1] ?? ''))) {
      step.words.forEach(({ value }) => vars.set(value.slice(0, value.indexOf('=')), value.slice(value.indexOf('=') + 1)));
    } else if (step.words.length > 0 || !step.isPlain) {
      steps.push(step);
    }

    before = step.words.length === 0 && after === '\n' ? before : after;
    isTarget = false;
    step = { words: [], isPlain: true };
  };

  while (at < text.length) {
    const rest = text.slice(at);
    const operator = /^(?:&&|\|\||[;|\n\r])/u.exec(rest)?.[0];

    if (operator) {
      botBashParseClose(operator);
      at += operator.length;

      if (operator === '\n' && ends.length > 0) {
        const after = botBashParseText(text, at, ends);

        if (after === null) {
          return null;
        }

        at = after;
        ends = [];
      }
    } else if (BASH_HEREDOC.test(rest)) {
      const [whole = '', dash, , word = ''] = BASH_HEREDOC.exec(rest) ?? [];

      ends.push({ word, hasTabs: dash === '-' });
      hasText = true;
      step.isPlain = false;
      at += whole.length;
    } else if (/^[<>&]/u.test(rest)) {
      if (/^<[<(]|^>\(/u.test(rest)) {
        return null;
      }

      step.isPlain = false;
      isTarget = !rest.startsWith('&') || isTarget;
      at += 1;
    } else if (/^\s/u.test(rest)) {
      at += 1;
    } else {
      const read = botBashParseWord(text, at, vars);

      if (!read) {
        return null;
      }

      if (read.word.value !== '' || read.word.isQuoted) {
        step.words.push({ ...read.word, isTarget });
        isTarget = false;
      }

      at = read.end;
    }
  }

  botBashParseClose('');

  return ends.length === 0 ? { steps, hasText } : null;
}
