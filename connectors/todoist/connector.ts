import type { ModuleConnector } from '@miolo/module-kit';

export default {
  id: 'todoist',
  name: 'Todoist',
  icon: '<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><rect width="24" height="24" rx="6" fill="#e44332"/><text x="12" y="16.5" font-family="system-ui,sans-serif" font-size="13" font-weight="700" fill="#ffffff" text-anchor="middle">T</text></svg>',
  ways: [
    {
      kind: 'mcp',
      url: 'https://ai.todoist.net/mcp',
      about: 'Read and manage your Todoist tasks and projects.',
    },
  ],
} satisfies ModuleConnector;
