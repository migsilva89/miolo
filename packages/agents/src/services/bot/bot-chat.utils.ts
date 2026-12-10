import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context';
import { botAttachment, botAttachmentMessage } from '@miolo/contracts';
import { match, P } from 'ts-pattern';
import { botChatDeleted, botChatDraft } from '../../types/bot.types';
import { collaborationShown, collaborationTalkNoteData } from '../../types/collaboration.types';
import { ATTACHMENT_ENTRY, ATTACHMENT_SEND_TOOL } from '../attachment/attachment.constants';
import { backgroundToolItems } from '../background/background-tool.utils';
import { backgroundDocument } from '../background/background.constants';
import { BROWSER_SHOT_TOOL } from '../browser/browser.constants';
import { COLLABORATION } from '../collaboration/collaboration.constants';
import { IMAGE_TOOL } from '../image/image.constants';
import { judgeDocument } from '../judge/judge.constants';
import { memoryBotScope, memoryRead } from '../memory/memory.utils';
import { modelNarration, modelWindow } from '../model/model.utils';
import { pinDocument } from '../pin/pin.constants';
import { QUESTION_OWNER_ANSWER } from '../question/question.constants';
import { reactionDocument } from '../reaction/reaction.constants';
import { ROUTINE, ROUTINE_QUIET } from '../routine/routine.constants';
import { skillRead } from '../skill/skill.utils';
import { botQuestionFirst } from './bot-question.utils';
import { botQueueItems } from './bot-queue.utils';
import { BOT_CHAT_DELETE, BOT_CHAT_IMAGE_TOKENS, BOT_COMPACT_DISMISSED, BOT_FAILURE_TEXT_MAX, BOT_SHOWN_FROM, BOT_TOOL_TEXT_MAX } from './bot.constants';
import type * as BotTypes from '../../types/bot.types';
import type { AssistantMessage, Message, UserMessage } from '@earendil-works/pi-ai';
import type * as PiDurableTypes from '@earendil-works/pi-durable';
import type * as ContractsTypes from '@miolo/contracts';

function botChatText(message: Message): string {
  return match(message.content)
    .with(P.string, (text) => text)
    .otherwise((blocks) => blocks.flatMap((block) => (block.type === 'text' ? [block.text] : [])).join(''));
}

function botChatThinking(message: Message): string | null {
  const text = match(message.content)
    .with(P.string, () => '')
    .otherwise((blocks) => blocks.flatMap((block) => (block.type === 'thinking' && !modelNarration(block) ? [block.thinking] : [])).join('\n\n').trim());

  return text || null;
}

function botChatUsageAdd(before: ContractsTypes.BotMessage['usage'], usage: NonNullable<ContractsTypes.BotMessage['usage']>): ContractsTypes.BotMessage['usage'] {
  return {
    model: usage.model,
    tokens: (before?.tokens ?? 0) + usage.tokens,
    cached: (before?.cached ?? 0) + usage.cached,
    cost: (before?.cost ?? 0) + usage.cost,
  };
}

function botChatDrafting(message: Message): ContractsTypes.BotChat['drafting'] {
  const call = match(message.content)
    .with(P.string, () => undefined)
    .otherwise((blocks) => blocks.flatMap((block) => (block.type === 'toolCall' ? [block] : [])).at(-1));

  if (!call) {
    return null;
  }

  const { path, content } = botChatDraft.parse(call.arguments);

  return { tool: call.name, path: path ?? null, lines: content ? content.split('\n').length : 0 };
}

function botChatToolResults(entries: readonly PiDurableTypes.EntryRecord[]): Map<string, { isError: boolean; output: string }> {
  return new Map(entries.flatMap((entry) => (entry.model ?? []).flatMap((message) => (message.role === 'toolResult' ? [[message.toolCallId, {
    isError: message.isError,
    output: message.content.flatMap((block) => (block.type === 'text' ? [block.text] : ['[image]'])).join('\n').slice(0, BOT_TOOL_TEXT_MAX),
  }] as const] : []))));
}

function botChatFailureText(error: string | undefined): string {
  const text = (error ?? 'The bot could not answer.')
    .split(/; (?:details|stack)=|\n\s+at /u)[0]
    ?.replaceAll(/(?<=^|[\s"'(=])(?:[A-Za-z]:\\|\/)(?:[^\s"';]+[\\/])+([^\s"';\\/]+)/gu, '$1')
    .trim() ?? '';

  const said = /^([^{]*)\{.*"message":"([^"]+)"/u.exec(text);
  const shown = said ? `${said[1]}${said[2]}`.trim() : text;

  return shown.length > BOT_FAILURE_TEXT_MAX ? `${shown.slice(0, BOT_FAILURE_TEXT_MAX)}…` : shown;
}

function botChatAssistantParts(assistant: AssistantMessage, results: ReturnType<typeof botChatToolResults>): ContractsTypes.BotMessagePart[] {
  const parts = assistant.content.flatMap((block): ContractsTypes.BotMessagePart[] => match(block)
    .with({ type: 'text' }, ({ text }) => [{ type: 'text' as const, text }])
    .with({ type: 'thinking' }, (thought) => {
      const narration = modelNarration(thought);

      return narration ? [{ type: 'text' as const, text: `${narration}\n\n` }] : [];
    })
    .with({ type: 'toolCall' }, (call) => {
      const result = results.get(call.id);
      let status: ContractsTypes.BotToolCall['status'] = 'running';

      if (result) {
        status = result.isError ? 'failed' : 'done';
      }

      const tool = {
        id: call.id, name: call.name, input: JSON.stringify(call.arguments, null, 2).slice(0, BOT_TOOL_TEXT_MAX), status, output: result?.output ?? null,
      };

      return [{ type: 'tool' as const, tool }];
    })
    .otherwise(() => []))
    .reduce<ContractsTypes.BotMessagePart[]>((merged, part) => {
      const previous = merged.at(-1);

      if (part.type === 'text' && previous?.type === 'text') {
        previous.text += part.text;
      } else {
        merged.push(part);
      }

      return merged;
    }, [])
    .filter((part) => part.type !== 'text' || part.text.trim() !== '');

  return assistant.stopReason === 'error' ? [...parts, { type: 'failure' as const, text: botChatFailureText(assistant.errorMessage) }] : parts;
}

function botChatSentFile(part: ContractsTypes.BotMessagePart): ContractsTypes.BotAttachment[] {
  if (part.type !== 'tool' || ![ATTACHMENT_SEND_TOOL, IMAGE_TOOL, BROWSER_SHOT_TOOL].includes(part.tool.name) || part.tool.status !== 'done' || !part.tool.output?.startsWith('{')) {
    return [];
  }

  try {
    const parsed = botAttachment.safeParse(JSON.parse(part.tool.output.split('\n')[0] ?? ''));

    return parsed.success ? [parsed.data] : [];
  } catch {
    return [];
  }
}

function botChatTalkSide(id: string, name: string): ContractsTypes.BotMessageTalk['from'] {
  const cut = id.indexOf('/');

  return { instanceId: id.slice(0, cut), botId: id.slice(cut + 1), name };
}

function botChatTalk(entry: PiDurableTypes.EntryRecord): ContractsTypes.BotMessageTalk | undefined {
  const note = entry.kind === COLLABORATION.talkNote ? collaborationTalkNoteData.safeParse(entry.data) : null;

  if (!note?.success) {
    return undefined;
  }

  const { deliveryId, conversationId, fromId, fromName, toId, toName, asked, answer, threadName } = note.data;

  return { deliveryId, conversationId, from: botChatTalkSide(fromId, fromName), to: botChatTalkSide(toId, toName), asked, answer, threadName };
}

function botChatMessageAdd(messages: ContractsTypes.BotMessage[], entry: PiDurableTypes.EntryRecord, results: ReturnType<typeof botChatToolResults>) {
  const [message] = entry.model ?? [];

  match(message)
    .with({ role: 'user' }, (user) => {
      const attached = entry.kind === ATTACHMENT_ENTRY ? botAttachmentMessage.safeParse(entry.data) : null;
      const shown = BOT_SHOWN_FROM.has(entry.kind) ? collaborationShown.safeParse(entry.data) : null;
      const attachments = attached?.success ? attached.data.attachments : [];
      const attachedText = attached?.success ? (attached.data.text.trim() || attachments.map((file) => file.name).join(', ')) : null;
      const text = shown?.success ? shown.data.text : attachedText ?? botChatText(user);

      const talk = botChatTalk(entry);

      messages.push({
        id: String(entry.id), entryId: entry.id, role: 'user', at: user.timestamp, endedAt: user.timestamp, reactions: [], pinned: false, attachments, from: talk?.from.name ?? shown?.data?.from ?? null, talk, parts: [{ type: 'text', text: talk?.asked ?? text }], thinking: '', usage: null,
      });
    })
    .with({ role: 'assistant' }, (assistant) => {
      const parts = botChatAssistantParts(assistant, results);
      const last = messages.at(-1);
      const hasText = parts.some((part) => part.type === 'text');
      const sent = parts.flatMap(botChatSentFile);

      const usage = { model: assistant.model, tokens: assistant.usage.totalTokens, cached: assistant.usage.cacheRead, cost: assistant.usage.cost.total };
      const thought = botChatThinking(assistant) ?? '';

      if (parts.length === 0) {
        if (last?.role === 'assistant') {
          last.thinking = [last.thinking, thought].filter(Boolean).join('\n\n');
          last.endedAt = assistant.timestamp;
          last.usage = botChatUsageAdd(last.usage, usage);
        }

        return;
      }

      if (last?.role === 'assistant') {
        last.parts.push(...parts);
        last.thinking = [last.thinking, thought].filter(Boolean).join('\n\n');
        last.attachments.push(...sent);
        last.entryId = hasText ? entry.id : last.entryId;
        last.endedAt = assistant.timestamp;
        last.usage = botChatUsageAdd(last.usage, usage);
      } else {
        messages.push({
          id: String(entry.id), entryId: entry.id, role: 'assistant', at: assistant.timestamp, endedAt: assistant.timestamp, reactions: [], pinned: false, attachments: sent, from: null, parts, thinking: thought, usage,
        });
      }
    })
    .otherwise(() => undefined);
}

const BOT_CHAT_EARLIER_MAX = 400;

const BOT_CHAT_COMPACTION = 'pi.compaction';

const BOT_CHAT_RESET = 'pi.reset';

const botChatEarlierSeen = new Map<string, { first: number; entries: readonly PiDurableTypes.EntryRecord[] }>();

export function botChatDrop(target: BotTypes.BotTargetParams, conversationId: number) {
  botChatEarlierSeen.delete(`${target.instanceId}/${target.botId}/${conversationId}`);
}

async function botChatEarlier(target: BotTypes.BotTargetParams, open: BotTypes.BotOpen, view: PiDurableTypes.ConversationView) {
  const first = view.entries.length > 0 ? view.entries[0].id : 0;

  if (first <= 1) {
    return [];
  }

  const key = `${target.instanceId}/${target.botId}/${open.conversation.id}`;
  const seen = botChatEarlierSeen.get(key);

  if (seen?.first === first) {
    return seen.entries;
  }

  const page = await open.conversation.commit(async (tx) => tx.scanEntries({
    conversationId: open.conversation.id,
    // SAFETY: entry IDs are consecutive integers; the newest one before the active range is one less than its first.
    maxEntryId: (first - 1) as PiDurableTypes.EntryId,
    order: 'descending',
  }, BOT_CHAT_EARLIER_MAX, undefined), BACKGROUND_CONTEXT);

  const entries = [...page.items].reverse();

  botChatEarlierSeen.set(key, { first, entries });

  return entries;
}

function botChatSummary(entry: PiDurableTypes.EntryRecord): string {
  const message = entry.model?.at(0);
  const text = message?.role === 'user' ? botChatText(message) : '';

  return /<summary>([\s\S]*?)<\/summary>/u.exec(text)?.[1]?.trim() ?? text;
}

export function botChatIsQuiet(view: PiDurableTypes.ConversationView): boolean {
  const asked = [...view.entries].reverse().find((entry) => entry.kind !== 'pi.assistant' && entry.kind !== 'pi.tool-result' && entry.kind !== 'pi.system' && entry.kind !== QUESTION_OWNER_ANSWER);
  const reply = [...view.entries].reverse().find((entry) => entry.kind === 'pi.assistant')?.model?.at(-1);

  return asked?.kind === ROUTINE.message && reply?.role === 'assistant' && botChatText(reply).trim().toUpperCase() === ROUTINE_QUIET;
}

export function botChatRun(view: PiDurableTypes.ConversationView): BotTypes.BotChatRun | undefined {
  // SAFETY: 'pi.live' is pi-durable's own LiveDoc, whose committed value is always a LiveState.
  const live = view.docs['pi.live'] as PiDurableTypes.LiveState | undefined;

  return live?.run ? { taskId: live.run.taskId, first: live.run.first ?? null } : undefined;
}

export function botChatSameRun(previous: BotTypes.BotChatRun, current: BotTypes.BotChatRun | undefined): boolean {
  if (!current) {
    return false;
  }

  return previous.first === null ? previous.taskId === current.taskId : previous.first === current.first;
}

function botChatContextUsed(entries: readonly PiDurableTypes.EntryRecord[]): number {
  const compactedAt = entries.find((entry) => entry.kind === BOT_CHAT_COMPACTION)?.id ?? 0;
  const answered = entries.filter((entry) => entry.id > compactedAt && (entry.model ?? []).some((message) => message.role === 'assistant')).at(-1);
  const assistant = [...(answered?.model ?? [])].reverse().find((message) => message.role === 'assistant');
  const base = assistant?.role === 'assistant' ? assistant.usage.totalTokens : 0;
  const counted = answered ? entries.filter((entry) => entry.id > answered.id) : entries;
  const messages = counted.flatMap((entry) => entry.model ?? []);
  const parts = messages.flatMap((message) => (message.role === 'user' || message.role === 'toolResult' ? botChatParts(message.content) : []));
  const images = parts.filter((part) => part.type === 'image').length;
  const text = messages.map((message) => (message.role === 'user' || message.role === 'toolResult' ? { ...message, content: botChatParts(message.content).filter((part) => part.type !== 'image') } : message));

  return base + Math.round(JSON.stringify(text).length / 4) + images * BOT_CHAT_IMAGE_TOKENS;
}

function botChatParts(content: UserMessage['content']): Exclude<UserMessage['content'], string> {
  return Array.isArray(content) ? content : [{ type: 'text', text: content }];
}

function botChatHead(transcript: readonly PiDurableTypes.EntryRecord[]) {
  const head = transcript.filter((entry) => entry.kind === BOT_CHAT_RESET || entry.kind === BOT_CHAT_COMPACTION).at(-1);
  const sessionFirst = head?.kind === BOT_CHAT_RESET ? head.id : undefined;

  return {
    summary: head?.kind === BOT_CHAT_COMPACTION ? head : undefined,
    sessionFirst,
    active: head ? transcript.filter((entry) => entry.id >= head.id) : transcript,
  };
}

function botChatJudged(parts: ContractsTypes.BotMessagePart[], judged: Record<string, ContractsTypes.BotJudged>): ContractsTypes.BotMessagePart[] {
  return parts.map((part) => (part.type === 'tool' && Object.hasOwn(judged, part.tool.id) ? { ...part, tool: { ...part.tool, judged: judged[part.tool.id] } } : part));
}

export function botChat(
  view: PiDurableTypes.ConversationView,
  question: ContractsTypes.BotQuestion | null,
  extra: BotTypes.BotChatExtra = {},
): ContractsTypes.BotChat {
  const { reactions = {}, pins = [], earlier = [], memoryNotes = [], skillNote = null, windowTokens = null, compactDismissed = null } = extra;
  // SAFETY: 'pi.live' is pi-durable's own LiveDoc, whose committed value is always a LiveState.
  const live = view.docs['pi.live'] as PiDurableTypes.LiveState | undefined;
  const writing = live?.generation?.message;
  const results = botChatToolResults([...earlier, ...view.entries]);

  const deleted = new Set([...earlier, ...view.entries]
    .flatMap((entry) => (entry.kind === BOT_CHAT_DELETE ? botChatDeleted.parse(entry.data ?? {}).entryIds : [])));

  const messages: ContractsTypes.BotMessage[] = [];

  const transcript = [...earlier, ...view.entries];
  const entryIds = new Set<number>(transcript.map((entry) => entry.id));

  transcript.filter((entry) => entry.kind !== BOT_CHAT_COMPACTION && !deleted.has(entry.id)).forEach((entry) => botChatMessageAdd(messages, entry, results));

  const { summary, sessionFirst, active } = botChatHead(transcript);
  const keptFirst = summary?.head;

  return {
    busy: live?.run !== undefined,
    writing: writing ? botChatText(writing) : null,
    thinking: writing ? botChatThinking(writing) : null,
    drafting: writing ? botChatDrafting(writing) : null,
    messages: messages.map((message) => ({
      ...message,
      reactions: reactions[String(message.entryId)] ?? [],
      pinned: pins.includes(message.entryId),
      parts: botChatJudged(message.parts, extra.judged ?? {}),
    })),
    question,
    queued: botQueueItems(view),
    background: extra.background ?? [],
    sessionStart: sessionFirst === undefined ? null : messages.find((message) => message.entryId >= sessionFirst)?.entryId ?? sessionFirst,
    summaryStart: summary && keptFirst !== undefined ? messages.find((message) => message.entryId >= keptFirst)?.entryId ?? null : null,
    summaryText: summary ? botChatSummary(summary) : null,
    compacting: (live?.compactions?.length ?? 0) > 0,
    compactFailure: live?.compactionFailure && String(live.compactionFailure.taskId) !== compactDismissed ? live.compactionFailure.error : null,
    memoryNotes: memoryNotes.filter((note) => entryIds.has(note.afterEntryId)),
    skillNote,
    context: windowTokens ? { usedTokens: botChatContextUsed(active), windowTokens } : null,
  };
}

export async function botChatFrame(
  deps: BotTypes.BotServiceDeps,
  target: BotTypes.BotTargetParams,
  open: BotTypes.BotOpen,
  view: PiDurableTypes.ConversationView,
) {
  const doc = await open.harness.snapshot(reactionDocument, open.conversation.id, BACKGROUND_CONTEXT);
  const pinned = await open.harness.snapshot(pinDocument, open.conversation.id, BACKGROUND_CONTEXT);
  const judged = await open.harness.snapshot(judgeDocument, open.conversation.id, BACKGROUND_CONTEXT);
  const background = await open.harness.snapshot(backgroundDocument, open.conversation.id, BACKGROUND_CONTEXT);
  const dismissed = await open.harness.snapshot(BOT_COMPACT_DISMISSED, open.conversation.id, BACKGROUND_CONTEXT);

  const found = deps.find(target);
  const memoryNotes = found ? memoryRead(memoryBotScope(found.dir)).log : [];
  const learned = found ? skillRead(found.dir).note : null;
  const skillNote = learned && (learned.conversationId ?? open.root.id) === open.conversation.id ? learned : null;

  return botChat(view, botQuestionFirst(deps, target), {
    reactions: doc?.reactions,
    judged: judged?.judged,
    pins: pinned?.pins,
    earlier: await botChatEarlier(target, open, view),
    memoryNotes,
    skillNote,
    windowTokens: modelWindow(deps.models.runtime, [found?.model, found?.fallback]),
    background: backgroundToolItems(background),
    compactDismissed: dismissed?.taskId,
  });
}
