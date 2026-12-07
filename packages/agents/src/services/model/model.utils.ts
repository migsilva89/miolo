import { botCompactShare } from '@miolo/contracts';
import { match, P } from 'ts-pattern';
import { modelRoute } from '../../types/model.types';
import { modelStream } from './model-stream.utils';
import { MODEL_NARRATION, MODEL_ROUTE_PROVIDER, MODEL_SIGNATURE_HEAD, MODEL_STREAM_IDLE_MS } from './model.constants';
import type { BotTarget } from '../../types/bot.types';
import type { ModelRoute } from '../../types/model.types';
import type { Models } from '@earendil-works/pi-ai/models';
import type { ModelRuntime } from '@earendil-works/pi-coding-agent';
import type { ModelRef } from '@earendil-works/pi-durable';
import type * as ContractsTypes from '@miolo/contracts';

export function modelWindow(runtime: ModelRuntime, models: (ContractsTypes.BotModel | undefined)[]): number | null {
  const windows = models.flatMap((model) => (model ? [runtime.getModel(model.provider, model.id)?.contextWindow ?? 0] : [])).filter((size) => size > 0);

  return windows.length > 0 ? Math.min(...windows) : null;
}

export function modelCompaction(runtime: ModelRuntime, target: Pick<BotTarget, 'model' | 'fallback' | 'compactAt'>) {
  const contextWindow = modelWindow(runtime, [target.model, target.fallback]);

  return contextWindow ? { reserveTokens: Math.round(contextWindow * (1 - botCompactShare(contextWindow, target.compactAt))) } : null;
}

export function modelNarration(block: { type: string; thinking?: string; thinkingSignature?: string }): string | null {
  const isNarration = block.type === 'thinking' && Buffer.from((block.thinkingSignature ?? '').slice(0, MODEL_SIGNATURE_HEAD), 'base64').includes(MODEL_NARRATION);

  return isNarration && block.thinking?.trim() ? block.thinking.trim() : null;
}

export function modelRef(route: ModelRoute): ModelRef {
  return { provider: MODEL_ROUTE_PROVIDER, modelId: JSON.stringify(route) };
}

function modelParse(id: string): ModelRoute | undefined {
  try {
    return modelRoute.parse(JSON.parse(id));
  } catch {
    return undefined;
  }
}

export function modelRouted(runtime: ModelRuntime): Models {
  const modelGet: Models['getModel'] = (provider, id) => match(provider)
    .with(MODEL_ROUTE_PROVIDER, () => match(modelParse(id))
      .with(P.nonNullable, (route) => {
        const primary = runtime.getModel(route.primary.provider, route.primary.id);
        const fallback = route.fallback ? runtime.getModel(route.fallback.provider, route.fallback.id) : undefined;

        return match(primary ?? fallback)
          .with(P.nonNullable, (model) => ({
            ...model,
            provider,
            id,
            contextWindow: Math.min(primary?.contextWindow ?? model.contextWindow, fallback?.contextWindow ?? model.contextWindow),
          }))
          .otherwise(() => undefined);
      })
      .otherwise(() => undefined))
    .otherwise(() => runtime.getModel(provider, id));

  const modelStreamSimple: Models['streamSimple'] = (model, context, given) => {
    const routed = model.provider === MODEL_ROUTE_PROVIDER ? modelParse(model.id) : undefined;

    const options = {
      ...given,
      cacheRetention: given?.cacheRetention ?? 'long' as const,
      timeoutMs: MODEL_STREAM_IDLE_MS.get(routed?.primary.provider ?? model.provider) ?? given?.timeoutMs,
    };

    return match(routed)
      .with(P.nonNullable, (route) => modelStream(runtime, {
        route,
        context,
        options,
      }))
      .otherwise(() => runtime.streamSimple(model, context, options));
  };

  const modelCompleteSimple: Models['completeSimple'] = (model, context, options) => modelStreamSimple(model, context, options).result();

  return new Proxy(runtime, {
    get: (target, property) => match(property)
      .with('getModel', () => modelGet)
      .with('streamSimple', () => modelStreamSimple)
      .with('completeSimple', () => modelCompleteSimple)
      .otherwise(() => {
        // SAFETY: this Proxy only wraps a ModelRuntime, so every property it is asked for is read from that runtime.
        const value = target[property as keyof ModelRuntime];

        return match(value).with(P.instanceOf(Function), (method) => method.bind(target)).otherwise(() => value);
      }),
  });
}
