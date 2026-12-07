import { chatToolTitle } from '../chat/chat.utils';
import type { ActivityRun } from '../../types/activity.types';
import type { BotMessage } from '@miolo/contracts';

export function activityRuns(messages: BotMessage[]): ActivityRun[] {
  return messages.reduce<ActivityRun[]>((runs, message) => {
    if (message.talk) {
      return runs;
    }

    if (message.role === 'user') {
      const text = message.parts.flatMap((part) => (part.type === 'text' ? [part.text] : [])).join(' ');

      runs.push({
        id: message.id,
        trigger: message.from ?? 'You',
        request: text,
        at: message.at,
        steps: [],
        reply: '',
        isFailed: false,
      });

      return runs;
    }

    const run = runs.at(-1);

    if (!run) {
      return runs;
    }

    message.parts.forEach((part) => {
      if (part.type === 'tool') {
        run.steps.push({
          id: part.tool.id,
          title: chatToolTitle(part.tool.name),
          status: part.tool.status,
        });
      } else if (part.type === 'failure') {
        run.isFailed = true;
        run.reply = part.text;
      } else {
        run.reply = part.text;
      }
    });

    return runs;
  }, []).reverse();
}

export function activityWhen(at: number): string {
  return new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(at);
}
