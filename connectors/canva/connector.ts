import type { ModuleConnector } from '@miolo/module-kit';

export default {
  id: 'canva',
  name: 'Canva',
  icon: '<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><rect width="24" height="24" rx="6" fill="#00c4cc"/><text x="12" y="16.5" font-family="system-ui,sans-serif" font-size="13" font-weight="700" fill="#ffffff" text-anchor="middle">C</text></svg>',
  ways: [
    {
      kind: 'mcp',
      url: 'https://mcp.canva.com/mcp',
      about: 'Find, create and export your Canva designs.',
    },
  ],
} satisfies ModuleConnector;
