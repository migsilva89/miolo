import type { ModuleConnector } from '@miolo/module-kit';

export default {
  id: 'atlassian',
  name: 'Jira and Confluence',
  icon: '<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><rect width="24" height="24" rx="6" fill="#1868db"/><text x="12" y="16.5" font-family="system-ui,sans-serif" font-size="13" font-weight="700" fill="#ffffff" text-anchor="middle">A</text></svg>',
  ways: [
    {
      kind: 'mcp',
      url: 'https://mcp.atlassian.com/v1/mcp',
      about: 'Search, read and update Jira issues and Confluence pages in your Atlassian sites.',
    },
  ],
} satisfies ModuleConnector;
