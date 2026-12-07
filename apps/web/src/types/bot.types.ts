import { z } from 'zod';

export const botSeenMap = z.record(z.string(), z.number()).catch({});
