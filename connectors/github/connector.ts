import type { ModuleConnector } from '@miolo/module-kit';

export default {
  id: 'github',
  name: 'GitHub',
  icon: '<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><rect width="24" height="24" rx="6" fill="#24292f"/><path fill="#ffffff" d="M12 4.6a7.6 7.6 0 0 0-2.4 14.8c.38.07.52-.16.52-.37v-1.3c-2.1.46-2.55-1-2.55-1-.35-.88-.85-1.11-.85-1.11-.69-.47.05-.46.05-.46.77.05 1.17.79 1.17.79.68 1.16 1.78.83 2.22.63.07-.49.27-.83.49-1.02-1.68-.19-3.45-.84-3.45-3.74 0-.83.3-1.5.78-2.03-.08-.19-.34-.96.07-2 0 0 .64-.2 2.08.78a7.2 7.2 0 0 1 3.8 0c1.44-.98 2.08-.78 2.08-.78.41 1.04.15 1.81.07 2 .49.53.78 1.2.78 2.03 0 2.91-1.77 3.55-3.46 3.74.27.24.52.7.52 1.41v2.09c0 .2.14.44.52.37A7.6 7.6 0 0 0 12 4.6z"/></svg>',
  ways: [
    {
      kind: 'mcp',
      url: 'https://api.githubcopilot.com/mcp/',
      about: 'Read and work on your GitHub repositories, issues, pull requests and notifications.',
      clientIdName: 'MIOLO_GITHUB_CLIENT_ID',
      device: {
        code: 'https://github.com/login/device/code',
        token: 'https://github.com/login/oauth/access_token',
        scopes: ['repo', 'read:org', 'read:user', 'user:email', 'read:packages', 'write:packages', 'read:project', 'project', 'gist', 'notifications'],
      },
    },
  ],
} satisfies ModuleConnector;
