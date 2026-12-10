import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context';
import { randomUUID } from 'node:crypto';
import { match, P } from 'ts-pattern';
import { memoryRecapReply } from '../../types/memory.types';
import { ATTACHMENT_ENTRY } from '../attachment/attachment.constants';
import { modelNarration } from '../model/model.utils';
import { QUESTION_OWNER_ANSWER } from '../question/question.constants';
import { SKILL_CONTEXT_MAX, SKILL_REVIEW_ANSWER, SKILL_REVIEW_ASK, SKILL_REVIEW_AUTO, SKILL_REVIEW_RULES, SKILL_STEP_CHARS } from '../skill/skill.constants';
import { skillProposed, skillRead } from '../skill/skill.utils';
import { memoryToolFlush } from './memory-tool.utils';
import {
  MEMORY_RECAP_AFTER_TURNS,
  MEMORY_RECAP_PROMPT,
  MEMORY_RECAP_QUIET_MS,
  MEMORY_RECAP_QUIET_TURNS,
  MEMORY_RECAP_SHOWN_CHARS,
  MEMORY_RECAP_WINDOW,
} from './memory.constants';
import { memoryApply, memoryBotScope, memoryCheapModel, memoryLogged, memoryRead, memoryRedact, memorySpaceScope, memorySpent, memoryUpdate } from './memory.utils';
import type * as BotTypes from '../../types/bot.types';
import type { MemoryFile, MemoryRecapState } from '../../types/memory.types';
import type { Message } from '@earendil-works/pi-ai';
import type * as PiDurableTypes from '@earendil-works/pi-durable';

const memoryRecapRunning = new Set<string>();

const memoryRecapQuiet = new Map<string, ReturnType<typeof setTimeout>>();

const MEMORY_RECAP_OWNER_KINDS = new Set(['pi.user', ATTACHMENT_ENTRY]);

const MEMORY_RECAP_INNER_KINDS = new Set(['pi.assistant', 'pi.tool-result', 'pi.system', QUESTION_OWNER_ANSWER]);

function memoryRecapText(message: Message): string {
  return match(message.content)
    .with(P.string, (text) => text)
    .otherwise((blocks) => blocks.flatMap((block) => (block.type === 'text' ? [block.text] : [modelNarration(block) ?? ''])).join(''));
}

function memoryRecapSteps(entries: readonly PiDurableTypes.EntryRecord[], secrets: string[]): string {
  return entries.flatMap((entry) => (entry.model ?? []).flatMap((message) => {
    if (message.role === 'assistant') {
      return message.content.flatMap((block) => (block.type === 'toolCall' ? [`Step: ${block.name} ${JSON.stringify(block.arguments).slice(0, SKILL_STEP_CHARS)}`] : []));
    }

    return message.role === 'toolResult' && message.isError ? [`Failed: ${message.toolName}: ${memoryRecapText(message).slice(0, SKILL_STEP_CHARS)}`] : [];
  })).map((line) => memoryRedact(line, secrets)).join('\n');
}

export async function memoryRecapSecrets(deps: BotTypes.BotServiceDeps, target: BotTypes.BotTarget): Promise<string[]> {
  const seen = await deps.secrets.seen(target).catch(() => []);
  const values = await Promise.all(seen.map(async ({ qualified }) => deps.secrets.source.queries.value({ name: qualified }).catch(() => null)));

  return values.flatMap((value) => (value ? [value] : []));
}

function memoryRecapStateOf(file: MemoryFile, conversationId: number): MemoryRecapState {
  return new Map(Object.entries(file.reviews)).get(String(conversationId)) ?? { reviewedEntry: 0, answers: 0 };
}

function memoryRecapKey(target: BotTypes.BotTarget, conversationId: number): string {
  return `${target.instanceId}/${target.botId}/${conversationId}`;
}

export function memoryRecapDrop(target: BotTypes.BotTarget, conversationId: number) {
  const key = memoryRecapKey(target, conversationId);

  clearTimeout(memoryRecapQuiet.get(key));
  memoryRecapQuiet.delete(key);
}

export async function memoryRecap(deps: BotTypes.BotServiceDeps, target: BotTypes.BotTarget, open: Pick<BotTypes.BotOpen, 'conversation'>): Promise<void> {
  const key = memoryRecapKey(target, open.conversation.id);

  if (memoryRecapRunning.has(key)) {
    return;
  }

  memoryRecapRunning.add(key);

  try {
    const scope = memoryBotScope(target.dir);
    const file = memoryRead(scope);

    const page = await open.conversation.commit(async (tx) => tx.scanEntries({
      conversationId: open.conversation.id,
      order: 'descending',
    }, MEMORY_RECAP_WINDOW * 2, undefined), BACKGROUND_CONTEXT);

    const { reviewedEntry } = memoryRecapStateOf(file, open.conversation.id);
    const entries = [...page.items].reverse().filter((entry) => entry.id > reviewedEntry);
    const latest = entries.at(-1)?.id ?? reviewedEntry;
    const reviewed = { [String(open.conversation.id)]: { reviewedEntry: latest, answers: 0 } };
    const said = entries.filter((entry) => MEMORY_RECAP_OWNER_KINDS.has(entry.kind) || entry.kind === 'pi.assistant');
    const secrets = await memoryRecapSecrets(deps, target);
    const wantsSkills = target.skillLearning !== 'off';

    const chat = said.slice(-MEMORY_RECAP_WINDOW).flatMap((entry) => (entry.model ?? []).flatMap((message) => {
      const text = message.role === 'user' || message.role === 'assistant' ? memoryRecapText(message).trim() : '';

      return text ? [`${message.role === 'user' ? 'Owner' : 'Bot'}: ${memoryRedact(text, secrets)}`] : [];
    })).join('\n\n');

    const steps = wantsSkills ? memoryRecapSteps(entries.slice(-MEMORY_RECAP_WINDOW * 2), secrets) : '';

    const model = await memoryCheapModel(deps, target);

    if (!chat || !said.some((entry) => MEMORY_RECAP_OWNER_KINDS.has(entry.kind)) || !model) {
      await memoryUpdate(scope, (now) => ({ ...now, reviews: { ...now.reviews, ...reviewed } }));

      return;
    }

    const space = memorySpaceScope(target);

    const shown = JSON.stringify({
      count: file.memories.length,
      limit: scope.limit,
      memories: file.memories,
      spaceMemories: space ? memoryRead(space).memories.map((memory) => memory.text) : [],
    }).slice(0, MEMORY_RECAP_SHOWN_CHARS);

    const learned = wantsSkills ? skillRead(target.dir) : null;

    const usageId = randomUUID();

    const reply = await deps.models.models.completeSimple(model, {
      systemPrompt: learned ? [MEMORY_RECAP_PROMPT, SKILL_REVIEW_RULES, target.skillLearning === 'auto' ? SKILL_REVIEW_AUTO : SKILL_REVIEW_ASK, SKILL_REVIEW_ANSWER].join('\n\n') : MEMORY_RECAP_PROMPT,
      messages: [{
        role: 'user',
        content: [
          `<memories>${shown}</memories>`,
          learned ? `<learned_skills>${JSON.stringify({ skills: learned.skills.map(({ slug, name, description }) => ({ slug, name, description })), declined: learned.declined })}</learned_skills>` : '',
          `<chat>\n${learned && steps ? `${chat}\n\n${steps}` : chat}\n</chat>`,
        ].filter(Boolean).join('\n\n'),
        timestamp: Date.now(),
      }],
    });

    await memorySpent(scope, reply, 'memory', usageId);

    if (reply.stopReason === 'error' || reply.stopReason === 'aborted') {
      return;
    }

    const text = memoryRecapText(reply);
    const answer = memoryRecapReply.safeParse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));

    const ops = answer.success
      ? answer.data.operations.map((op) => (op.type === 'forget' ? op : { ...op, text: memoryRedact(op.text, secrets), always: op.type === 'add' ? op.always : null }))
      : [];

    await memoryUpdate(scope, (now) => {
      const applied = memoryApply(now.memories, ops, 'review', scope.limit);

      return {
        ...now,
        memories: applied.memories,
        reviews: { ...now.reviews, ...reviewed },
        log: memoryLogged(now, latest, applied.changes),
      };
    });

    if (learned && answer.success && answer.data.skill) {
      await skillProposed(deps, target, answer.data.skill, `${chat}\n\n${steps}`.slice(-SKILL_CONTEXT_MAX), secrets, open.conversation.id);
    }
  } finally {
    memoryRecapRunning.delete(key);
  }
}

export async function memoryRecapAfterRun(
  deps: BotTypes.BotServiceDeps,
  target: BotTypes.BotTarget,
  open: Pick<BotTypes.BotOpen, 'conversation'>,
  view: PiDurableTypes.ConversationView,
): Promise<void> {
  const key = memoryRecapKey(target, open.conversation.id);
  const last = [...view.entries].reverse().find((entry) => entry.kind === 'pi.assistant' || entry.kind === 'pi.tool-result');
  const reply = last?.model?.at(-1);
  const isDone = reply?.role === 'assistant' && reply.stopReason !== 'error' && reply.stopReason !== 'aborted';

  await memoryToolFlush(target, open.conversation.id, isDone, last?.id ?? 0, async () => memoryRecapSecrets(deps, target));

  const asked = [...view.entries].reverse().find((entry) => !MEMORY_RECAP_INNER_KINDS.has(entry.kind));

  if (!target.memory || !target.learns || !isDone || !asked || !MEMORY_RECAP_OWNER_KINDS.has(asked.kind)) {
    return;
  }

  const scope = memoryBotScope(target.dir);

  const counted = await memoryUpdate(scope, (file) => {
    const state = memoryRecapStateOf(file, open.conversation.id);

    return { ...file, reviews: { ...file.reviews, [String(open.conversation.id)]: { ...state, answers: state.answers + 1 } } };
  });

  const { answers } = memoryRecapStateOf(counted, open.conversation.id);
  clearTimeout(memoryRecapQuiet.get(key));

  if (answers >= MEMORY_RECAP_AFTER_TURNS) {
    await memoryRecap(deps, target, open);

    return;
  }

  memoryRecapQuiet.set(key, setTimeout(() => {
    memoryRecapQuiet.delete(key);

    if (memoryRecapStateOf(memoryRead(scope), open.conversation.id).answers >= MEMORY_RECAP_QUIET_TURNS) {
      void memoryRecap(deps, deps.find(target) ?? target, open).catch(() => undefined);
    }
  }, MEMORY_RECAP_QUIET_MS));
}
