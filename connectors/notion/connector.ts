import type { ModuleConnector } from '@miolo/module-kit';

export default {
  id: 'notion',
  name: 'Notion',
  icon: '<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><rect width="24" height="24" rx="6" fill="#ffffff"/><text x="12" y="16.5" font-family="system-ui,sans-serif" font-size="13" font-weight="700" fill="#111111" text-anchor="middle">N</text></svg>',
  ways: [
    {
      kind: 'mcp',
      url: 'https://mcp.notion.com/mcp',
      about: 'Read and write the Notion pages and databases you share.',
    },
  ],
} satisfies ModuleConnector;
