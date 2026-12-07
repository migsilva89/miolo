import type { ModuleConnector } from '@miolo/module-kit';

export default {
  id: 'microsoft',
  name: 'Microsoft',
  icon: '<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><rect x="2" y="2" width="9.5" height="9.5" fill="#f25022"/><rect x="12.5" y="2" width="9.5" height="9.5" fill="#7fba00"/><rect x="2" y="12.5" width="9.5" height="9.5" fill="#00a4ef"/><rect x="12.5" y="12.5" width="9.5" height="9.5" fill="#ffb900"/></svg>',
  ways: [
    {
      kind: 'oauth',
      authorize: 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize',
      token: 'https://login.microsoftonline.com/common/oauth2/v2.0/token',
      clientIdName: 'MIOLO_MICROSOFT_CLIENT_ID',
      scopes: {
        mail: ['Mail.ReadWrite', 'Mail.Send'],
        calendar: ['Calendars.ReadWrite'],
        files: ['Files.ReadWrite'],
        contacts: ['Contacts.ReadWrite'],
        tasks: ['Tasks.ReadWrite'],
      },
      always: ['openid', 'email', 'profile', 'offline_access', 'User.Read'],
      params: { prompt: 'select_account' },
      accountClaims: ['email', 'preferred_username'],
    },
  ],
} satisfies ModuleConnector;
