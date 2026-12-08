import { HELLO_EXAMPLES } from './hello.constants';
import type * as HelloSchemas from './hello.schemas';
import type { z } from 'zod';

export function helloWaiting(store: z.infer<typeof HelloSchemas.helloWaitingSource>, hidden: string[]): z.infer<typeof HelloSchemas.helloWaitingItem>[] {
  const shown = HELLO_EXAMPLES.filter((example) => !hidden.includes(example.value)).map((example): string => example.label);

  return [
    ...store.mail.drafts.map((draft) => ({ example: 'Mail', bot: 'Mail round', text: `A reply to ${draft.to} is ready to send` })),
    ...store.money.proposal ? [{ example: 'Finances', bot: 'Budget check', text: 'A charge was taken twice' }] : [],
    ...store.servers.proposal ? [{ example: 'Servers', bot: 'Server watch', text: `${store.servers.proposal.name} is almost full` }] : [],
    ...store.jira.proposal ? [{ example: 'Jira', bot: 'Standup', text: `${store.jira.proposal.key} can move to Done` }] : [],
  ].filter((item) => shown.includes(item.example));
}

export function helloAgo(at: number, now: number) {
  const minutes = Math.round((now - at) / 60_000);
  const hours = Math.round(minutes / 60);

  if (minutes < 1) {
    return 'just now';
  }

  if (minutes < 60) {
    return `${minutes} min ago`;
  }

  return hours < 24 ? `${hours} h ago` : `${Math.round(hours / 24)} d ago`;
}

export function helloEuro(value: number) {
  const digits = Number.isInteger(value) ? 0 : 2;

  return `${value < 0 ? '−' : ''}€${Math.abs(value).toLocaleString('en', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
}
