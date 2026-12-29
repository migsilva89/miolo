import { botCommandArgs } from '../../types/bot.types';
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
  const input = JSON.stringify(call.arguments);
  const isCommand = botCommandArgs.parse(call.arguments).command !== '';
  const limit = isCommand ? JUDGE.commandChars : JUDGE.argumentChars;

  const { answers } = await judgeAsk(deps, source, key, {
    bot: call.bot,
    instructions: call.instructions.slice(0, JUDGE.instructionChars),
    request: call.asked.map((text) => text.slice(0, JUDGE.messageChars)).join('\n\n'),
    call: { tool: call.tool, input: input.slice(0, limit) },
    rules: {
      allow: rules.filter((rule) => rule.behavior === 'allow').map((rule) => rule.when),
      askFirst: rules.filter((rule) => rule.behavior === 'ask').map((rule) => rule.when),
    },
  }, JUDGE_QUESTIONS);

  return { safe: answers?.safe ?? null, askFirst: answers?.askFirst ?? null, isCut: isCommand && input.length > limit };
}
