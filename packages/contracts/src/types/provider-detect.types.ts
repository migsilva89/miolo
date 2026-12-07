import { z } from 'zod';

export const providerDetected = z.object({
  provider: z.string(),
  email: z.string().nullable(),
  plan: z.string().nullable(),
});

export const providerDetectedList = z.array(providerDetected);

export type ProviderDetected = z.infer<typeof providerDetected>;
