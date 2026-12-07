import { BOT_QUESTION_ANSWER } from '@miolo/contracts';

export function questionAnswerText(choices: string[], other: string | null) {
  const chose = choices.length > 0 ? `${BOT_QUESTION_ANSWER.chose}${choices.join(', ')}` : '';
  const wrote = other ? `${BOT_QUESTION_ANSWER.wrote}"${other}"` : '';

  return [chose, wrote].filter(Boolean).join('\n');
}
