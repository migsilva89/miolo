import { z } from 'zod';
import type { ToolRegistration } from '@earendil-works/pi-durable';
import type { McpClient } from '@earendil-works/pi-mcp';
import type { McpOAuthProvider } from '@earendil-works/pi-mcp/oauth';
import type { BotMcpCatalog } from '@miolo/contracts';

export const botMcpDocument = z.object({
  mcpServers: z.record(z.string().trim().min(1), z.json()),
});

const botMcpCommon = z.object({
  description: z.string().optional(),
  enabled: z.boolean().optional(),
  disabled: z.boolean().optional(),
});

export const botMcpServer = z.union([
  botMcpCommon.extend({
    command: z.string().trim().min(1),
    args: z.array(z.string()).optional(),
    cwd: z.string().min(1).optional(),
    env: z.record(z.string(), z.string()).optional(),
    type: z.literal('stdio').optional(),
    url: z.never().optional(),
  }),
  botMcpCommon.extend({
    url: z.url({ protocol: /^https?$/ }),
    headers: z.record(z.string(), z.string()).optional(),
    type: z.literal('http').optional(),
    command: z.never().optional(),
  }),
]);

export const botMcpAuthRecord = z.object({
  serverUrl: z.string().url(),
  redirectUrl: z.string().url(),
  tokens: z.object({ access_token: z.string().min(1), token_type: z.string().min(1) }).passthrough().optional(),
}).passthrough();

export interface BotMcpEntry {
  name: string;
  source: string;
  config: z.infer<typeof botMcpServer>;
  isBotLocal: boolean;
}

export interface BotMcpConfig {
  servers: BotMcpEntry[];
  diagnostics: BotMcpCatalog['diagnostics'];
}

export interface BotMcpConnection {
  fingerprint: string;
  sourceFingerprint: string;
  client: McpClient;
  active: boolean;
  tools: ToolRegistration[];
  catalog: BotMcpCatalog['servers'][number]['tools'];
  ready: Promise<void>;
  hasToolChanges: boolean;
  error?: string;
  detail?: string;
  needsLogin?: boolean;
}

export interface BotMcpServiceParams {
  credentials: {
    get: (serverUrl: string) => Promise<string | null>;
    set: (serverUrl: string, value: string | null) => Promise<void>;
  };
  openUrl: (url: string) => void;
  onAuthorized: () => Promise<void>;
  client: (serverUrl: string) => BotMcpClient | null;
}

export interface BotMcpServiceDeps extends BotMcpServiceParams {
  connections: Map<string, BotMcpConnection>;
  preparing: Map<string, Promise<void>>;
  sessions: Map<string, BotMcpAuthSession>;
  providers: Map<string, { redirectUrl: string; provider: McpOAuthProvider }>;
}

export interface BotMcpAuthSession {
  status: 'pending' | 'authorized' | 'failed';
  error?: string;
  reason?: string;
  userCode?: string;
  verificationUri?: string;
  expiresAt?: number;
  abort?: AbortController;
}

export interface BotMcpDevice {
  code: string;
  token: string;
  scopes?: string[];
}

export interface BotMcpDevicePoll {
  clientId: string;
  device: BotMcpDevice;
  deviceCode: string;
  expiresAt: number;
  signal: AbortSignal;
}

export interface BotMcpClient {
  clientId: string;
  device?: BotMcpDevice;
}

export const botMcpDeviceCode = z.object({
  device_code: z.string().min(1),
  user_code: z.string().min(1),
  verification_uri: z.url({ protocol: /^https$/ }),
  expires_in: z.number().positive(),
  interval: z.number().positive().optional(),
});

export const botMcpDeviceToken = z.object({
  access_token: z.string().min(1).optional(),
  token_type: z.string().min(1).optional(),
  refresh_token: z.string().min(1).optional(),
  expires_in: z.number().positive().optional(),
  scope: z.string().optional(),
  error: z.string().optional(),
  interval: z.number().positive().optional(),
});
