import { JUDGE_BARS } from '@miolo/contracts';
import { chatSkillRead } from '../../types/chat.types';
import type * as ContractsTypes from '@miolo/contracts';

export function chatTraceSeconds(ms: number): string {
  const seconds = ms / 1000;

  return seconds < 10 ? `${seconds.toFixed(1)}s` : `${Math.round(seconds)}s`;
}

export function chatTraceFigures({ steps }: ContractsTypes.BotTrace, now: number) {
  const start = Math.min(...steps.map((step) => step.startedAt));
  const end = Math.max(...steps.map((step) => step.endedAt ?? now));
  const lengths = steps.map((step) => (step.endedAt ?? now) - step.startedAt);
  const longest = Math.max(...lengths);

  return {
    start,
    span: Math.max(1, end - start),
    cost: steps.reduce((total, step) => total + (step.cost ?? 0), 0),
    tokens: steps.reduce((total, step) => total + (step.tokens ?? 0), 0),
    models: steps.filter((step) => step.kind === 'model').length,
    tools: steps.filter((step) => step.kind === 'tool').length,
    errors: steps.filter((step) => step.status === 'failed').length,
    slowest: steps.length > 1 ? lengths.indexOf(longest) : -1,
  };
}

export function chatTraceTools(message: ContractsTypes.BotMessage): ContractsTypes.BotToolCall[] {
  return message.parts.flatMap((part) => (part.type === 'tool' ? [part.tool] : []));
}

export function chatTraceSkill(tool: ContractsTypes.BotToolCall): string | null {
  if (tool.name !== 'read') {
    return null;
  }

  try {
    const read = chatSkillRead.safeParse(JSON.parse(tool.input));

    return read.success ? read.data.path.split('/').at(-2) ?? null : null;
  } catch {
    return null;
  }
}

function chatTraceJudgedRule(judged: ContractsTypes.BotJudged): boolean {
  return judged.askFirst !== null && judged.askFirst > JUDGE_BARS.askFirst;
}

export function chatTraceJudgedTag(judged: ContractsTypes.BotJudged): string {
  const score = judged.probability === null ? 'no answer' : `${Math.round(judged.probability * 100)}%`;

  if (judged.isAllowed) {
    return `Auto · Jev ${score}`;
  }

  return chatTraceJudgedRule(judged) ? 'Jev · your rule asked you' : `Jev ${score} · asked you`;
}

export function chatTraceJudgedNote(judged: ContractsTypes.BotJudged): string {
  if (chatTraceJudgedRule(judged)) {
    return 'Jev: one of your "Ask first" rules applies, so it asks you.';
  }

  const score = judged.probability === null ? 'Jev gave no answer in time' : `Jev was ${Math.round(judged.probability * 100)}% sure`;

  return `${score}: Auto access asks you below ${JUDGE_BARS.safe * 100}%.`;
}

export function chatTraceJudgedLog(judged: ContractsTypes.BotJudged): string {
  const safe = judged.probability === null ? 'Jev gave no answer in time.' : `Jev was ${Math.round(judged.probability * 100)}% sure it is safe and asked for.`;
  const rule = chatTraceJudgedRule(judged) ? 'It found one of your "Ask first" rules applies.' : 'None of your "Ask first" rules applies.';
  const outcome = judged.isAllowed ? 'It ran without asking you.' : 'So it asked you first.';

  return [
    'Asked: is this safe to run without asking you, and does one of your rules say to ask first?',
    `${safe} ${rule}`,
    `${outcome} Jev took ${(judged.ms / 1000).toFixed(1)}s.`,
  ].join('\n');
}
