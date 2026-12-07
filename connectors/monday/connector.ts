import type { ModuleConnector } from '@miolo/module-kit';

export default {
  id: 'monday',
  name: 'monday.com',
  icon: '<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><rect width="24" height="24" rx="6" fill="#6161ff"/><text x="12" y="16.5" font-family="system-ui,sans-serif" font-size="13" font-weight="700" fill="#ffffff" text-anchor="middle">m</text></svg>',
  ways: [
    {
      kind: 'mcp',
      url: 'https://mcp.monday.com/mcp',
      about: 'Read and update your monday.com boards and items.',
    },
  ],
} satisfies ModuleConnector;
