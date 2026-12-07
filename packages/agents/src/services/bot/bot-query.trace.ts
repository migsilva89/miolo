import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context';
import { botTraceGenerationState, botTraceTask, botTraceToolInput } from '../../types/bot.types';
import { BOT_TRACE_PAGE } from './bot.constants';
import { botOpen } from './bot.utils';
import type * as BotTypes from '../../types/bot.types';
import type { AssistantMessage } from '@earendil-works/pi-ai';
import type * as PiDurableTypes from '@earendil-works/pi-durable';
import type { BotTrace, BotTraceStep } from '@miolo/contracts';

export async function botQueryTrace(deps: BotTypes.BotServiceDeps, params: BotTypes.BotTraceParams): Promise<BotTrace> {
  const { storage, conversation } = await botOpen(deps, params);
  const conversationId = conversation.id;
  const models = new Map<number, { startedAt: number; endedAt: number | null }>();
  const tools = new Map<string, { startedAt: number; endedAt: number | null }>();

  const botTraceEntries = async (cursor?: PiDurableTypes.Cursor): Promise<PiDurableTypes.EntryRecord[]> => {
    // SAFETY: from and to are entry ids the chat itself returned; EntryId is pi's branded number.
    const page = await storage.scanEntries({
      conversationId,
      minEntryId: params.from as PiDurableTypes.EntryId,
      maxEntryId: params.to as PiDurableTypes.EntryId,
      order: 'ascending',
    }, BOT_TRACE_PAGE, cursor, BACKGROUND_CONTEXT);

    return page.next ? [...page.items, ...await botTraceEntries(page.next)] : [...page.items];
  };

  const botTraceTimes = async (cursor?: PiDurableTypes.Cursor): Promise<void> => {
    const page = await storage.scanTasks({ conversationId, order: 'descending' }, BOT_TRACE_PAGE, cursor, BACKGROUND_CONTEXT);

    const tasks = page.items.flatMap((item) => {
      const task = botTraceTask.safeParse(item);

      return task.success ? [task.data] : [];
    });

    for (const task of tasks) {
      const times = task.startedAt === undefined ? null : { startedAt: task.startedAt, endedAt: task.endedAt ?? null };
      const tool = task.kind === 'pi.tool' ? botTraceToolInput.safeParse(task.input) : null;
      const generation = task.kind === 'pi.generation' ? botTraceGenerationState.safeParse(task.state) : null;

      if (times && tool?.success) {
        tools.set(tool.data.callId, times);
      } else if (times && generation?.success) {
        models.set(generation.data.outcome.result.entryId, times);
      }
    }

    if (page.next && !tasks.some((task) => task.id < params.from)) {
      await botTraceTimes(page.next);
    }
  };

  const botTraceLabel = (assistant: AssistantMessage) => {
    const text = assistant.content.flatMap((block) => (block.type === 'text' ? [block.text] : [])).join('').trim();

    return text.split('\n', 1)[0]?.slice(0, 120) || 'Thinking';
  };

  const [entries] = await Promise.all([
    botTraceEntries(),
    botTraceTimes(),
  ]);

  const results = entries.flatMap((entry) => (entry.model ?? []).flatMap((message) => (message.role === 'toolResult' ? [message] : [])));
  const failed = new Set(results.flatMap((result) => (result.isError ? [result.toolCallId] : [])));
  const ended = new Set(results.map((result) => result.toolCallId));

  const steps = entries.flatMap((entry): BotTraceStep[] => (entry.model ?? []).flatMap((message): BotTraceStep[] => {
    if (message.role !== 'assistant') {
      return [];
    }

    const calls = message.content.flatMap((block) => (block.type === 'toolCall' ? [block] : []));
    const model = models.get(Number(entry.id));

    const toolStarts = calls.flatMap((call) => {
      const started = tools.get(call.id)?.startedAt;

      return started === undefined ? [] : [started];
    });

    const modelStep: BotTraceStep = {
      kind: 'model',
      label: botTraceLabel(message),
      toolId: null,
      startedAt: model?.startedAt ?? message.timestamp,
      endedAt: toolStarts.length > 0 ? Math.min(...toolStarts) : model?.endedAt ?? null,
      status: message.stopReason === 'error' ? 'failed' : 'done',
      tokens: message.usage.totalTokens,
      cost: message.usage.cost.total,
    };

    const toolSteps = calls.map((call): BotTraceStep => {
      const times = tools.get(call.id);
      const status = failed.has(call.id) ? 'failed' : 'done';

      return {
        kind: 'tool',
        label: call.name,
        toolId: call.id,
        startedAt: times?.startedAt ?? modelStep.endedAt ?? message.timestamp,
        endedAt: times?.endedAt ?? null,
        status: ended.has(call.id) ? status : 'running',
        tokens: null,
        cost: null,
      };
    });

    return [modelStep, ...toolSteps];
  }));

  return { steps };
}
