import { Type } from 'typebox';
import { z } from 'zod';

export const historyToolPage = z.object({
  limit: z.number().int().min(1).max(100).optional(),
  cursor: z.record(z.string(), z.json()).optional(),
  conversationId: z.number().int().positive().optional().describe('Another of your conversations, from a bot_search result; default this one'),
  around: z.number().int().positive().optional().describe('An entryId from a bot_search result: read the messages around it'),
}).strict();

export const historyToolSearch = z.object({
  query: z.string().trim().min(1).max(200),
  limit: z.number().int().min(1).max(10).optional(),
  conversation: z.enum(['all', 'this']).optional().describe('all (default): every conversation you have had; this: only this one'),
  cursor: z.record(z.string(), z.json()).optional(),
}).strict();

export const historyToolPageParameters = Type.Unsafe<z.infer<typeof historyToolPage>>(z.toJSONSchema(historyToolPage));
export const historyToolSearchParameters = Type.Unsafe<z.infer<typeof historyToolSearch>>(z.toJSONSchema(historyToolSearch));
