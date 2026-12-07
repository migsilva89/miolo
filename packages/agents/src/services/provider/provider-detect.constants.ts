export const PROVIDER_DETECT = {
  claudeProvider: 'anthropic',
  codexProvider: 'openai-codex',
  keychain: '/usr/bin/security',
  keychainService: 'Claude Code-credentials',
  keychainTimeoutMs: 3000,
  claudeFile: '.credentials.json',
  claudeAccountFile: '.claude.json',
  codexFile: 'auth.json',
} as const;
