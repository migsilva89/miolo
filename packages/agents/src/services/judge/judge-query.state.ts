import { JUDGE } from './judge.constants';
import type * as JudgeTypes from '../../types/judge.types';
import type * as ContractsTypes from '@miolo/contracts';

export async function judgeQueryState(deps: JudgeTypes.JudgeServiceParams): Promise<ContractsTypes.JudgeState> {
  const { runtime } = deps.models;

  return {
    source: deps.source(),
    ready: {
      'openrouter': runtime.hasConfiguredAuth('openrouter'),
      'typesafe': await deps.keys.get(JUDGE.key) !== null,
      'opencode': runtime.hasConfiguredAuth('opencode'),
      'cloudflare-workers-ai': runtime.hasConfiguredAuth('cloudflare-workers-ai'),
    },
    rules: deps.rules(),
  };
}
