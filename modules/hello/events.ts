import { HELLO_EVENT_MAILS, HELLO_EVENT_MINUTES } from './hello.constants';
import type { ModuleEvents } from '@miolo/module-kit';

export default {
  kinds: [{ id: 'mail.arrived', label: 'Mail arrived', description: 'A made-up mail arrives in the example inbox every few minutes.' }],
  check: (_context, since) => {
    const slot = Math.floor(Date.now() / (HELLO_EVENT_MINUTES * 60_000));
    const mail = HELLO_EVENT_MAILS[slot % HELLO_EVENT_MAILS.length] ?? HELLO_EVENT_MAILS[0];
    const isNew = since !== null && since !== String(slot);

    return {
      since: String(slot),
      events: isNew ? [{ kind: 'mail.arrived', key: `mail-${slot}`, title: `Mail from ${mail.from} · ${mail.subject}`, text: mail.body }] : [],
    };
  },
} satisfies ModuleEvents;
