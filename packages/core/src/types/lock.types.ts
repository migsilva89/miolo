import { z } from 'zod';

export const lockFile = z.object({
  pid: z.number().int(),
  port: z.number().int(),
  token: z.string(),
  version: z.string().optional(),
});

export const lockErrorCode = z.object({ code: z.string() });

export type LockFile = z.infer<typeof lockFile>;

export interface LockServiceDeps {
  dataDir: string;
}
