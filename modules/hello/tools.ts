import { z } from 'zod';
import { HELLO_MAIL_PAGE } from './hello.constants';
import { helloDb, helloDid, helloDrafts, helloFactsOf, helloFactsSet, helloMails, helloRead, helloRestart } from './hello.store';
import { helloWaiting } from './hello.utils';
import type settings from './settings';
import type { ModuleTool, ModuleTools } from '@miolo/module-kit';

const helloNone = z.object({});

const helloDraftInput = z.object({ id: z.string().describe('The draft\'s id, from hello_overview or the Mail example.') });

const helloMailListInput = z.object({
  tag: z.enum(['reply', 'answered', 'travel', 'receipt', 'archived', 'fyi']).optional().describe('Only mails with this tag.'),
  limit: z.number().int().min(1).max(200).default(HELLO_MAIL_PAGE).describe('How many mails, newest first.'),
  cursor: z.string().optional().describe('The `next` of the previous page, to read on.'),
});

const helloOverview = {
  name: 'hello_overview',
  description: 'Read what waits for the owner across the tour\'s example spaces (Mail, Jira, Finances, Servers). The data is made up.',
  input: helloNone,
  run: (_input, { dataDir, settings: { examples } }) => {
    const items = helloWaiting(helloRead(dataDir), examples);

    return {
      kind: 'waiting',
      data: { items },
      text: items.length > 0 ? items.map((item) => `${item.example}: ${item.text} (${item.bot})`).join('\n') : 'Nothing waits for the owner.',
    };
  },
} satisfies ModuleTool<z.infer<typeof settings>, typeof helloNone>;

const helloMailSend = {
  name: 'hello_mail_send',
  description: 'Send one of the drafts waiting in the Mail example, by its id.',
  input: helloDraftInput,
  writes: true,
  changes: true,
  ask: () => 'Send this reply from the example mail account?',
  run: ({ id }, { dataDir }) => helloDb(dataDir, (db) => {
    const draft = helloDrafts(db).find((item) => item.id === id);

    if (!draft) {
      return `No draft ${id}.`;
    }

    db.transaction(() => {
      db.query('DELETE FROM drafts WHERE id = ?').run(id);
      db.query('UPDATE mails SET tag = ?, updated_at = ? WHERE id = ?').run('answered', Date.now(), draft.answers);
      helloDid(db, 'Mail round', `Sent your reply to ${draft.to}`);
    })();

    return `Sent to ${draft.to}.`;
  }),
} satisfies ModuleTool<z.infer<typeof settings>, typeof helloDraftInput>;

const helloJiraMove = {
  name: 'hello_jira_move',
  description: 'Move the issue the Standup routine proposed to Done in the Jira example.',
  input: helloNone,
  writes: true,
  changes: true,
  ask: () => 'Move the merged issue to Done?',
  run: (_input, { dataDir }) => helloDb(dataDir, (db) => {
    const key = helloFactsOf(db).jira.proposal?.key;

    if (!key) {
      return 'Nothing to move.';
    }

    db.transaction(() => {
      db.query('UPDATE issues SET status = ? WHERE key = ?').run('done', key);
      helloFactsSet(db, (facts) => {
        facts.jira.proposal = null;
      });
      helloDid(db, 'Standup', `Moved ${key} to Done`);
    })();

    return {
      text: `${key} is Done.`,
      changes: [
        {
          op: 'put',
          list: 'jira.issues',
          match: { key },
          item: { status: 'done' },
        },
        {
          op: 'set',
          path: 'jira.proposal',
          value: null,
        },
      ],
    };
  }),
} satisfies ModuleTool<z.infer<typeof settings>, typeof helloNone>;

const helloRefund = {
  name: 'hello_refund',
  description: 'In the Finances example, draft a refund email for the charge taken twice; the draft waits in Mail.',
  input: helloNone,
  writes: true,
  changes: true,
  ask: () => 'Draft a refund request for the charge taken twice?',
  run: (_input, { dataDir }) => helloDb(dataDir, (db) => {
    if (!helloFactsOf(db).money.proposal) {
      return 'Nothing to refund.';
    }

    db.transaction(() => {
      helloFactsSet(db, (facts) => {
        facts.money.proposal = null;
      });
      db.query('UPDATE transactions SET flag = ? WHERE flag IS NOT NULL').run('Refund asked');
      db.query('INSERT INTO drafts (id, recipient, subject, body, answers, created_at) VALUES (?, ?, ?, ?, NULL, ?)').run(
        `d${Date.now()}`,
        'StreamFlix support',
        'Charged twice on 18 November',
        'Hello, my card was charged €12.99 twice on 18 November for one subscription. Please refund the second charge. Thank you.',
        Date.now(),
      );
      helloDid(db, 'Budget check', 'Drafted a refund email');
    })();

    return 'The refund email is drafted; it waits in Mail.';
  }),
} satisfies ModuleTool<z.infer<typeof settings>, typeof helloNone>;

const helloServerClean = {
  name: 'hello_server_clean',
  description: 'In the Servers example, delete old backup logs on the machine Server watch found almost full.',
  input: helloNone,
  writes: true,
  changes: true,
  ask: () => 'Delete backup logs older than 30 days on the full machine?',
  run: (_input, { dataDir }) => helloDb(dataDir, (db) => {
    const name = helloFactsOf(db).servers.proposal?.name;

    if (!name) {
      return 'Every machine has room.';
    }

    db.transaction(() => {
      db.query('UPDATE machines SET disk = ? WHERE name = ?').run(53, name);
      helloFactsSet(db, (facts) => {
        facts.servers.proposal = null;
      });
      helloDid(db, 'Server watch', `Cleaned ${name}: 38 GB freed, disk at 53%`);
    })();

    return `${name} is at 53% now.`;
  }),
} satisfies ModuleTool<z.infer<typeof settings>, typeof helloNone>;

const helloStartOver = {
  name: 'hello_restart',
  description: 'Put the whole tour back as it started.',
  input: helloNone,
  writes: true,
  changes: true,
  ask: () => 'Start the tour over? Everything changed in it goes back as it was.',
  run: (_input, { dataDir }) => {
    helloRestart(dataDir);

    return 'The tour is back as it started.';
  },
} satisfies ModuleTool<z.infer<typeof settings>, typeof helloNone>;

const helloMailList = {
  name: 'hello_mail_list',
  description: 'List the Mail example\'s inbox, newest first, a page at a time; filter by tag. The data is made up.',
  input: helloMailListInput,
  run: (input, { dataDir }) => {
    const page = helloDb(dataDir, (db) => helloMails(db, input));

    return {
      kind: 'mails',
      data: page,
      text: page.items.map((mail) => `${mail.id} · ${mail.from}: ${mail.subject} (${mail.tag})`).join('\n') || 'No mail.',
    };
  },
} satisfies ModuleTool<z.infer<typeof settings>, typeof helloMailListInput>;

export default [
  helloOverview,
  helloMailList,
  helloMailSend,
  helloJiraMove,
  helloRefund,
  helloServerClean,
  helloStartOver,
] satisfies ModuleTools<z.infer<typeof settings>>;
