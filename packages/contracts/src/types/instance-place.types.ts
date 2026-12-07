import { z } from 'zod';

export const instancePlace = z.object({
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
});

export type InstancePlace = z.infer<typeof instancePlace>;
