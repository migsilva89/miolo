import type { ModuleDefinition } from '@miolo/module-kit';

export default {
  id: 'hello',
  name: 'Hello',
  description: 'Four spaces already at work: mail, Jira, money and servers, looked after by one guide bot. Made-up data, so try anything.',
  icon: '👋',
  example: 'What is waiting for me?',
  version: '0.1.0',
  starter: true,
  refresh: 1,
} satisfies ModuleDefinition;
