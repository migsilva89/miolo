export const PROVIDER = {
  maxSessions: 4,
  maxRetainedSessions: 16,
  maxEvents: 32,
  sessionTimeoutMs: 600_000,
  agentName: 'Miolo',
  credentialsFile: 'providers.json',
  piCredentialsFile: 'auth.json',
  modelsFile: 'models.json',
  deviceFile: 'device-id',
  browserMethod: 'browser',
} as const;

export const PROVIDER_OAUTH_MOVED = new Map([['openai', 'openai-codex']]);

export const PROVIDER_NAMES = new Map([['openai-codex', 'ChatGPT']]);

export const PROVIDER_LIMITS = {
  anthropic: { url: 'https://api.anthropic.com/api/oauth/usage', name: 'Claude' },
  'openai-codex': { url: 'https://chatgpt.com/backend-api/wham/usage', name: 'ChatGPT' },
} as const;

export const PROVIDER_LIMITS_IDS = ['anthropic', 'openai-codex'] as const;

export const PROVIDER_LIMITS_EVERY_MS = 5 * 60_000;

export const PROVIDER_LIMITS_BACKOFF_MAX_MS = 60 * 60_000;

export const PROVIDER_LIMITS_TIMEOUT_MS = 10_000;

export const PROVIDER_LIMITS_PROFILE_URL = 'https://api.anthropic.com/api/oauth/profile';
