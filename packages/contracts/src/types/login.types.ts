import { z } from 'zod';

const loginTab = { webviewId: z.number().int().positive() };

export const loginOffer = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('save'),
    host: z.string(),
    user: z.string(),
    isChange: z.boolean(),
  }),
  z.object({
    kind: z.literal('fill'),
    host: z.string(),
    users: z.array(z.string()).min(1),
  }),
]);

export const LOGIN_NOT_PICKED = 'not picked';

export const loginMessage = z.object({
  login: z.discriminatedUnion('do', [
    z.object({ do: z.literal('ask'), ...loginTab }),
    z.object({ do: z.literal('save'), ...loginTab }),
    z.object({ do: z.literal('skip'), ...loginTab }),
    z.object({ do: z.literal('never'), ...loginTab }),
    z.object({
      do: z.literal('fill'),
      ...loginTab,
      isSent: z.boolean(),
    }),
    z.object({ do: z.literal('list') }),
    z.object({
      do: z.literal('remove'),
      origin: z.string(),
      user: z.string(),
    }),
    z.object({ do: z.literal('allow'), origin: z.string() }),
  ]),
});

export const loginList = z.object({
  isAvailable: z.boolean(),
  logins: z.array(z.object({
    origin: z.string(),
    user: z.string(),
    savedAt: z.number(),
    spaces: z.array(z.string()),
  })),
  never: z.array(z.string()),
});

export type LoginOffer = z.infer<typeof loginOffer>;
export type LoginMessage = z.infer<typeof loginMessage>;
export type LoginList = z.infer<typeof loginList>;
