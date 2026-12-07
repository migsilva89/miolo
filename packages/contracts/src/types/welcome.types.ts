import { z } from 'zod';

export const welcomeState = z.object({
  show: z.boolean(),
});

export const welcomeChangeResult = z.void();

export type WelcomeState = z.infer<typeof welcomeState>;
