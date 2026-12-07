import { z } from 'zod';
import { botTarget } from './bot.types';

export const botMcpTool = z.object({
  name: z.string(),
  runtimeName: z.string(),
  title: z.string(),
  description: z.string(),
});

export const botMcpServer = z.object({
  name: z.string(),
  description: z.string(),
  source: z.string(),
  transport: z.enum(['stdio', 'http']),
  isEnabled: z.boolean(),
  isBotLocal: z.boolean(),
  status: z.enum(['disabled', 'disconnected', 'connecting', 'connected', 'error']),
  auth: z.enum(['none', 'required', 'authorized']),
  tools: z.array(botMcpTool),
});

export const botMcpCatalog = z.object({
  servers: z.array(botMcpServer),
  diagnostics: z.array(z.object({
    source: z.string(),
    server: z.string().optional(),
    message: z.string(),
  })),
});

export const botMcpShared = z.array(z.object({ name: z.string(), source: z.string() }));

export const botMcpAuthTarget = botTarget.extend({ name: z.string().trim().min(1) });

export const botMcpTestResult = z.object({
  isOk: z.boolean(),
  needsLogin: z.boolean(),
  tools: z.array(z.string()),
  reason: z.string().nullable(),
});

export const botMcpAddInput = botTarget.extend({
  name: z.string().trim().regex(/^[a-zA-Z0-9_-]{1,64}$/u, 'Use letters, digits, dashes and underscores'),
  address: z.string().trim().min(1).max(2000),
  isForAll: z.boolean(),
});

export const botMcpAuthStatus = z.object({
  status: z.enum(['none', 'pending', 'authorized', 'failed']),
  error: z.string().optional(),
  reason: z.string().optional(),
  userCode: z.string().optional(),
  verificationUri: z.string().optional(),
  expiresAt: z.number().optional(),
});

export type BotMcpCatalog = z.infer<typeof botMcpCatalog>;

export type BotMcpShared = z.infer<typeof botMcpShared>;

export type BotMcpAddInput = z.infer<typeof botMcpAddInput>;

export type BotMcpTestResult = z.infer<typeof botMcpTestResult>;

export type BotMcpAuthStatus = z.infer<typeof botMcpAuthStatus>;
