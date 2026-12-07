import { z } from 'zod';

export const OUTSIDE_WAIT_SECONDS_MAX = 240;

export const OUTSIDE_MCP_MODE = 'mcp';

export const outsideToolTarget = z.object({
  instanceId: z.string().min(1).describe('The space id from miolo_bots.'),
  botId: z.string().min(1).describe('The bot id from miolo_bots.'),
});

export const outsideToolSend = outsideToolTarget.extend({ message: z.string().trim().min(1).max(64_000) });

export const outsideToolRead = outsideToolTarget.extend({
  last: z.number().int().min(1).max(100).default(20).describe('How many messages; 20 by default.'),
});

const outsideAgent = z.object({ agent: z.string().trim().min(1).max(64) });

export const outsideBot = z.object({
  instanceId: z.string(),
  botId: z.string(),
  name: z.string(),
  space: z.string(),
  on: z.boolean(),
});

export const outsideBotList = z.array(outsideBot);

export const outsideSendInput = outsideToolSend.extend(outsideAgent.shape);

export const outsideSendResult = z.object({ deliveryId: z.string() });

export const outsideWaitInput = z.object({
  deliveryId: z.string().min(1),
  seconds: z.number().int().min(1).max(OUTSIDE_WAIT_SECONDS_MAX).default(120).describe('How long to wait this time; 120 by default.'),
});

export const outsideWaitResult = z.object({
  status: z.enum(['answered', 'working', 'waiting', 'unanswered']),
  text: z.string().nullable(),
});

export const outsideReadInput = outsideToolRead.extend(outsideAgent.shape);

export const outsideReadResult = z.object({
  messages: z.array(z.object({
    from: z.string(),
    at: z.number(),
    text: z.string(),
  })),
});

export const outsideSetup = z.object({
  command: z.array(z.string()),
  dataDir: z.string().nullable(),
});

export type OutsideBot = z.infer<typeof outsideBot>;
export type OutsideSendInput = z.infer<typeof outsideSendInput>;
export type OutsideWaitInput = z.infer<typeof outsideWaitInput>;
export type OutsideWaitResult = z.infer<typeof outsideWaitResult>;
export type OutsideReadInput = z.infer<typeof outsideReadInput>;
export type OutsideReadResult = z.infer<typeof outsideReadResult>;
export type OutsideSetup = z.infer<typeof outsideSetup>;
