import { judgeActionSave } from './judge-action.save';
import { judgeQueryCall } from './judge-query.call';
import { judgeQueryState } from './judge-query.state';
import type * as JudgeTypes from '../../types/judge.types';
import type * as ContractsTypes from '@miolo/contracts';

export function makeJudgeService(deps: JudgeTypes.JudgeServiceParams) {
  return {
    actions: {
      save: async (input: ContractsTypes.JudgeInput) => judgeActionSave(deps, input),
      rules: async (rules: ContractsTypes.JudgeRule[]) => {
        deps.setRules(rules);

        return judgeQueryState(deps);
      },
    },
    queries: {
      state: async () => judgeQueryState(deps),
      hasAskRules: (rules: ContractsTypes.JudgeRule[]) => deps.source() !== null && [...deps.rules(), ...rules].some((rule) => rule.behavior === 'ask'),
      call: async (call: JudgeTypes.JudgeCall) => judgeQueryCall(deps, call),
    },
  };
}

export type JudgeService = ReturnType<typeof makeJudgeService>;
