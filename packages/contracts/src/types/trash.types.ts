import { z } from 'zod';

export const TRASH_KEEP_DAYS = 30;

export const trashBy = z.discriminatedUnion('by', [
  z.object({
    by: z.literal('window'),
    screen: z.string(),
    userAgent: z.string().nullable(),
    host: z.string().nullable(),
    forwardedFor: z.string().nullable(),
    tailscaleUser: z.string().nullable(),
  }),
  z.object({
    by: z.literal('bot'),
    instanceId: z.string(),
    botId: z.string(),
  }),
]);

export const trashItem = z.object({
  trashId: z.string(),
  kind: z.enum(['space', 'bot']),
  label: z.string(),
  spaceLabel: z.string().nullable(),
  removedAt: z.number(),
  expiresAt: z.number(),
  by: z.string(),
});

export const trashList = z.array(trashItem);

export const trashTarget = z.object({ trashId: z.string().regex(/^(?:space|bot)-[0-9]+-[a-f0-9]+$/u) });

export const trashChangeResult = z.void();

export type TrashBy = z.infer<typeof trashBy>;
export type TrashItem = z.infer<typeof trashItem>;
export type TrashTarget = z.infer<typeof trashTarget>;
