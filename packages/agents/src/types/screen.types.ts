import { Type } from 'typebox';
import { z } from 'zod';

export const screenCaptureInput = z.object({
  target: z.enum(['screen', 'window']).describe('A whole display, or one window'),
  id: z.coerce.number().int().describe('The id of the display or window from screen_list'),
}).strict();

export const screenCaptureParameters = Type.Unsafe<z.input<typeof screenCaptureInput>>(z.toJSONSchema(screenCaptureInput, { io: 'input' }));

export const screenCaptureArgs = z.object({ target: z.string().optional(), id: z.coerce.number().optional() }).catch({});

export const screenNoParameters = Type.Object({}, { additionalProperties: false });

export type ScreenCaptureInput = z.output<typeof screenCaptureInput>;

export interface ScreenDisplay {
  id: number;
  name: string;
  width: number;
  height: number;
  scale: number;
  primary: boolean;
}

export interface ScreenWindow {
  id: number;
  app: string;
  title: string;
  width: number;
  height: number;
}

export interface ScreenDeps {
  dir: string;
  botId: string;
}

export type ScreenShot = { kind: 'shot'; png: Buffer; name: string } | { kind: 'failed'; reason: string };
