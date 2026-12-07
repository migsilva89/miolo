import { z } from 'zod';

export const noticeMuted = z.record(z.string(), z.number().nullable()).catch({});
