import { z } from 'zod';

export interface FontFamily {
  id: string;
  family: string;
  weights: number[];
  italic?: number[];
  package: () => string;
}

export const fontUnicode = z.record(z.string(), z.string());

export interface FontFile {
  name: string;
  path: string;
}
