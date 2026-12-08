import { JUDGE, JUDGE_QUESTIONS } from './judge.constants';
import { judgeAsk, judgeKey } from './judge.utils';
import type * as JudgeTypes from '../../types/judge.types';

export async function judgeQueryCall(deps: JudgeTypes.JudgeServiceParams, call: JudgeTypes.JudgeCall): Promise<JudgeTypes.JudgeVerdict | null> {
  const source = deps.source();
  const key = source ? await judgeKey(deps, source) : null;

  if (!source || (source === 'typesafe' && key === null)) {
    return null;
  }

  const rules = [...deps.rules(), ...call.rules];

  const { answers } = await judgeAsk(deps, source, key, {
    bot: call.bot,
    instructions: call.instructions.slice(0, JUDGE.instructionChars),
    request: call.asked.map((text) => text.slice(0, JUDGE.messageChars)).join('\n\n'),
    call: { tool: call.tool, input: JSON.stringify(call.arguments).slice(0, JUDGE.argumentChars) },
    rules: {
      allow: rules.filter((rule) => rule.behavior === 'allow').map((rule) => rule.when),
      askFirst: rules.filter((rule) => rule.behavior === 'ask').map((rule) => rule.when),
    },
  }, JUDGE_QUESTIONS);

  return { safe: answers?.safe ?? null, askFirst: answers?.askFirst ?? null };
}
