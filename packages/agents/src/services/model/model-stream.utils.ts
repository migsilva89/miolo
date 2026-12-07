import { createAssistantMessageEventStream } from '@earendil-works/pi-ai/utils/event-stream';
import { isContextOverflow } from '@earendil-works/pi-ai/utils/overflow';
import { isRetryableAssistantError } from '@earendil-works/pi-ai/utils/retry';
import { match, P } from 'ts-pattern';
import { modelPayload } from '../../types/model.types';
import type * as ModelTypes from '../../types/model.types';
import type * as PiAiTypes from '@earendil-works/pi-ai';
import type { ModelsSimpleStreamOptions } from '@earendil-works/pi-ai/models';
import type { ModelRuntime } from '@earendil-works/pi-coding-agent';

export function modelStream(runtime: ModelRuntime, { route, context, options }: ModelTypes.ModelRequest) {
  const stream = createAssistantMessageEventStream();
  const selections = [route.primary, ...(route.fallback ? [route.fallback] : [])];

  const usable = selections.flatMap((selection) => {
    const model = runtime.hasConfiguredAuth(selection.provider) ? runtime.getModel(selection.provider, selection.id) : undefined;

    return model ? [model] : [];
  });

  const first = usable.at(0);
  const backup = usable.at(1);

  if (!first) {
    stream.push(modelStreamFailure(route.primary, modelStreamUnavailable(selections), options));

    return stream;
  }

  const modelStreamRequest = async () => {
    let hasOutput = false;

    for await (const event of runtime.streamSimple(first, context, options)) {
      const shouldFallback = event.type === 'error'
        && backup !== undefined && !hasOutput && !options?.signal?.aborted
        && !modelStreamHasOutput(event.error)
        && event.error.usage.totalTokens === 0
        && modelStreamCanFallback(event.error);

      if (shouldFallback) {
        for await (const next of runtime.streamSimple(backup, context, options)) {
          stream.push(next);
        }
      } else {
        stream.push(event);
      }

      hasOutput ||= event.type !== 'error' && event.type !== 'done' && modelStreamHasOutput(event.partial);
    }
  };

  void modelStreamRequest().catch(() => {
    stream.push(modelStreamFailure({ provider: first.provider, id: first.id }, 'Model request failed.', options));
  });

  return stream;
}

export async function modelStreamSearch(
  runtime: ModelRuntime,
  { selection, systemPrompt, query, signal, kind, onUsage }: ModelTypes.ModelSearchRequest,
): Promise<ModelTypes.ModelSearchReply> {
  const model = runtime.hasConfiguredAuth(selection.provider) ? runtime.getModel(selection.provider, selection.id) : undefined;

  if (!model) {
    return { kind: 'skipped', reason: `${selection.provider}/${selection.id} cannot be used on this computer.` };
  }

  const tool = modelStreamSearchTool(model.api, kind);

  if (!tool) {
    return { kind: 'skipped', reason: `${selection.provider}/${selection.id} has no web ${kind} of its own.` };
  }

  const reply = await runtime.streamSimple(model, {
    systemPrompt,
    messages: [{ role: 'user', content: query, timestamp: Date.now() }],
  }, {
    signal,
    headers: kind === 'fetch' ? { 'anthropic-beta': 'web-fetch-2025-09-10' } : undefined,
    onPayload: (payload) => {
      const parsed = modelPayload.parse(payload);

      return { ...parsed, tools: [...(parsed.tools ?? []), tool] };
    },
  }).result();

  await onUsage(reply);

  if (reply.stopReason === 'error' || reply.stopReason === 'aborted') {
    return { kind: 'skipped', reason: reply.errorMessage ?? `The model's own web ${kind} failed.` };
  }

  return { kind: 'text', text: reply.content.flatMap((block) => (block.type === 'text' ? [block.text] : [])).join('') };
}

function modelStreamSearchTool(api: string, kind: ModelTypes.ModelSearchRequest['kind']): ModelTypes.ModelSearchTool | null {
  return match({ api, kind })
    .with({ api: 'anthropic-messages', kind: 'search' }, () => ({ type: 'web_search_20250305', name: 'web_search', max_uses: 3 }))
    .with({ api: 'anthropic-messages', kind: 'fetch' }, () => ({ type: 'web_fetch_20250910', name: 'web_fetch', max_uses: 2 }))
    .with({ api: P.union('openai-responses', 'azure-openai-responses', 'openai-codex-responses'), kind: 'search' }, () => ({ type: 'web_search' }))
    .otherwise(() => null);
}

function modelStreamUnavailable(selections: ModelTypes.ModelSelection[]): string {
  const models = selections.map((selection) => `${selection.provider}/${selection.id}`);

  return `This bot cannot answer: none of its models (${models.join(', ')}) can be used on this computer.`;
}

function modelStreamFailure(selection: ModelTypes.ModelSelection, errorMessage: string, options?: ModelsSimpleStreamOptions): PiAiTypes.AssistantMessageEvent {
  const stopReason = options?.signal?.aborted ? 'aborted' as const : 'error' as const;

  return {
    type: 'error',
    reason: stopReason,
    error: {
      role: 'assistant',
      content: [],
      api: 'openai-completions',
      provider: selection.provider,
      model: selection.id,
      usage: {
        input: 0,
        output: 0,
        cacheRead: 0,
        cacheWrite: 0,
        totalTokens: 0,
        cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
      },
      stopReason,
      errorMessage,
      timestamp: Date.now(),
    },
  };
}

function modelStreamCanFallback(message: PiAiTypes.AssistantMessage): boolean {
  return message.stopReason === 'error' && !isContextOverflow(message)
    && (isRetryableAssistantError(message)
      || /\b(401|403)\b|not configured|no (?:api key|credentials)|unauthorized|authentication|\bauth\b|oauth|token.*(?:expired|invalid)|insufficient_quota|quota exceeded|billing|usage limit/i.test(message.errorMessage ?? ''));
}

function modelStreamHasOutput(message: PiAiTypes.AssistantMessage): boolean {
  return message.content.some((block) => match(block)
    .with({ type: 'text' }, ({ text }) => text.length > 0)
    .with({ type: 'thinking' }, ({ thinking }) => thinking.length > 0)
    .with({ type: 'toolCall' }, () => true)
    .exhaustive());
}
