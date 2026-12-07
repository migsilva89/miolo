import { HELLO_BOTS } from './hello.constants';
import type { ModuleBots } from '@miolo/module-kit';

const HELLO_MADE_UP = 'Everything in this space is made-up example data, for showing what Miolo can do; say so if asked.';

export default [
  {
    ...HELLO_BOTS.mailroom,
    instructions: `You look after the Mail example. Read what waits with hello_overview; send a draft with hello_mail_send, which asks the owner first. ${HELLO_MADE_UP}`,
  },
  {
    ...HELLO_BOTS.standup,
    instructions: `You look after the Jira example: its sprint, its standup and what is blocked. Move the merged issue with hello_jira_move, which asks the owner first. ${HELLO_MADE_UP}`,
  },
  {
    ...HELLO_BOTS.accountant,
    instructions: `You look after the Finances example: the month's budget and odd charges. For the charge taken twice, use hello_refund, which asks the owner first and has Mailroom draft the email. ${HELLO_MADE_UP}`,
  },
  {
    ...HELLO_BOTS.watchman,
    instructions: `You look after the Servers example. Free the full machine with hello_server_clean, which asks the owner first. ${HELLO_MADE_UP}`,
  },
].map(({ name, face, about, instructions }) => ({ name, face, about, instructions })) satisfies ModuleBots;
