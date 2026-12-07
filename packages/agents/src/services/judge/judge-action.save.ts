import { judgeQueryState } from './judge-query.state';
import { JUDGE, JUDGE_KEY_TRY } from './judge.constants';
import { judgeAsk, judgeKey } from './judge.utils';
import type * as JudgeTypes from '../../types/judge.types';
import type * as ContractsTypes from '@miolo/contracts';

export async function judgeActionSave(deps: JudgeTypes.JudgeServiceParams, input: ContractsTypes.JudgeInput): Promise<ContractsTypes.JudgeSaveResult> {
  const { source, key } = input;
  const judgeRefuse = async (reason: string) => ({ ok: false, reason, state: await judgeQueryState(deps) });

  if (source === null) {
    deps.setSource(null);

    return { ok: true, reason: null, state: await judgeQueryState(deps) };
  }

  const apiKey = key ?? await judgeKey(deps, source);

  if (source === 'typesafe' && apiKey === null) {
    return judgeRefuse('Paste a TypeSafe key first.');
  }

  if (source !== 'typesafe' && !deps.models.runtime.hasConfiguredAuth(source)) {
    return judgeRefuse('Sign in to it in the list above first.');
  }

  const tried = await judgeAsk(deps, source, apiKey, JUDGE_KEY_TRY.state, { answer: JUDGE_KEY_TRY.question });

  if ((tried.answers?.answer ?? null) === null) {
    return judgeRefuse(/\((401|403)\)/u.test(tried.reason ?? '') ? 'It refused the key or the sign-in.' : `Jev did not answer: ${tried.reason}`);
  }

  if (source === 'typesafe' && key) {
    await deps.keys.set(JUDGE.key, key);
  }

  deps.setSource(source);

  return { ok: true, reason: null, state: await judgeQueryState(deps) };
}
