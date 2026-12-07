import type { ModuleConnector } from '@miolo/module-kit';

export default {
  id: 'linear',
  name: 'Linear',
  icon: '<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><rect width="24" height="24" rx="6" fill="#5e6ad2"/><text x="12" y="16.5" font-family="system-ui,sans-serif" font-size="13" font-weight="700" fill="#ffffff" text-anchor="middle">L</text></svg>',
  ways: [
    {
      kind: 'mcp',
      url: 'https://mcp.linear.app/mcp',
      about: 'Find, create and update Linear issues, projects and comments.',
    },
  ],
} satisfies ModuleConnector;
