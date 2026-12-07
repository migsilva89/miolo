import { z } from 'zod';

export const secretSetInput = z.object({
  instanceId: z.string(),
  key: z.string(),
  value: z.string().min(1).nullable(),
});

export const secretSetResult = z.void();

export type SecretSetInput = z.infer<typeof secretSetInput>;
