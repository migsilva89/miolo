import { Type } from 'typebox';
import { z } from 'zod';

const chromeRef = z.string().regex(/^@?e\d+$/u).transform((ref) => (ref.startsWith('@') ? ref : `@${ref}`));

const chromeText = z.string().max(5_000).refine((text) => !text.startsWith('-'), 'Text that starts with "-" cannot be typed into Chrome.');

export const chromeNone = z.object({});
export const chromeOpen = z.object({ address: z.url(), newTab: z.boolean().default(true) });
export const chromeRefInput = z.object({ ref: chromeRef });
export const chromeTypeInput = z.object({ ref: chromeRef, text: chromeText });
export const chromeChooseInput = z.object({ ref: chromeRef, option: chromeText.pipe(z.string().min(1)) });
export const chromePressInput = z.object({ key: z.string().regex(/^[A-Za-z0-9+]{1,30}$/u) });
export const chromeTabInput = z.object({ tab: z.number().int().nonnegative() });

export const chromeOpenParameters = Type.Object({
  address: Type.String({ description: 'The page address, with https://' }),
  newTab: Type.Optional(Type.Boolean({ description: 'Open it in a new tab (default true)' })),
});

export const chromeNoneParameters = Type.Object({});
export const chromeRefParameters = Type.Object({ ref: Type.String({ description: 'A reference from chrome_read, like @e3' }) });

export const chromeTypeParameters = Type.Object({
  ref: Type.String({ description: 'A reference from chrome_read, like @e3' }),
  text: Type.String({ description: 'The text to type; it replaces what the field held' }),
});

export const chromeChooseParameters = Type.Object({
  ref: Type.String({ description: 'A list (select) reference from chrome_read' }),
  option: Type.String({ description: 'The option to choose, by its name' }),
});

export const chromePressParameters = Type.Object({ key: Type.String({ description: 'A key such as Enter, Tab, Escape, ArrowDown or Control+a' }) });
export const chromeTabParameters = Type.Object({ tab: Type.Number({ description: 'The tab number from chrome_tabs' }) });

export interface ChromeState {
  found: Promise<string | null> | null;
}

export interface ChromeOutcome {
  text: string;
  isError: boolean;
}
