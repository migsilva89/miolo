import { z } from 'zod';

export const signInStartInput = z.object({
  instanceId: z.string(),
  key: z.string(),
});

export const signInTarget = z.object({ instanceId: z.string() });

export const signInSession = z.object({
  key: z.string(),
  userCode: z.string(),
  verificationUri: z.url({ protocol: /^https?$/u }),
  status: z.enum(['pending', 'done', 'failed', 'cancelled', 'expired']),
  reason: z.string().nullable(),
});

export const signInOptions = z.object({
  name: z.string(),
  deviceFlow: z.boolean(),
  found: z.string().nullable(),
  account: z.string().nullable(),
});

export const signInChangeResult = z.void();

export type SignInStartInput = z.infer<typeof signInStartInput>;

export type SignInSession = z.infer<typeof signInSession>;

export type SignInOptions = z.infer<typeof signInOptions>;
