import { helloRead } from './hello.store';
import type settings from './settings';
import type { ModuleNotes } from '@miolo/module-kit';
import type { z } from 'zod';

export default (({ dataDir }) => {
  const { mail, jira, money, servers } = helloRead(dataDir);
  const spent = money.categories.reduce((sum, category) => sum + category.spent, 0);

  return [
    { id: 'hello-mail', title: 'Example inbox', body: mail.inbox.map((item) => `${item.from}: ${item.subject}`).join('\n'), links: ['hello-money'], group: 'life', tone: 'rose' },
    { id: 'hello-sprint', title: `Example ${jira.sprint}`, body: jira.standup, links: [], group: 'work' },
    { id: 'hello-money', title: `Example ${money.month} budget`, body: `€${spent} of €${money.budget} spent`, links: ['hello-mail'], group: 'life', tone: 'rose' },
    { id: 'hello-servers', title: 'Example servers', body: servers.machines.map((machine) => `${machine.name}: disk at ${machine.disk}%`).join('\n'), links: [], group: 'work' },
  ];
}) satisfies ModuleNotes<z.infer<typeof settings>>;
