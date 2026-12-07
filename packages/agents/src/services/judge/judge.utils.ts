import { JUDGE, JUDGE_MODELS } from './judge.constants';
import type * as JudgeTypes from '../../types/judge.types';
import type { ClassifierQuestion, JsonObject } from '@earendil-works/pi-ai';
import type { JudgeSource } from '@miolo/contracts';

export async function judgeAsk(
  deps: JudgeTypes.JudgeServiceParams,
  source: JudgeSource,
  apiKey: string | null,
  state: JsonObject,
  questions: Record<string, ClassifierQuestion>,
) {
  const { runtime } = deps.models;
  const model = runtime.getModelOfType('classifier', source, JUDGE_MODELS[source]);

  if (!model) {
    return { answers: null, reason: `Jev (${source}/${JUDGE_MODELS[source]}) is not in this version of pi.` };
  }

  const signal = AbortSignal.timeout(JUDGE.timeoutMs);
  const result = await runtime.classify(model, { state, questions }, apiKey === null ? { signal } : { apiKey, signal });

  if (result.stopReason !== 'stop') {
    return { answers: null, reason: result.errorMessage ?? 'Jev gave no answer.' };
  }

  const answers = Object.fromEntries(Object.keys(questions).map((name) => {
    const answer = Object.hasOwn(result.answers, name) ? result.answers[name] : undefined;

    return [name, answer?.type === 'bool' ? answer.probability : null];
  }));

  return { answers, reason: null };
}

export async function judgeKey(deps: JudgeTypes.JudgeServiceParams, source: JudgeSource): Promise<string | null> {
  return source === 'typesafe' ? deps.keys.get(JUDGE.key) : null;
}
