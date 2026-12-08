import { z } from 'zod';

export const BROWSER_PARTITION_PREFIX = 'persist:miolo-';

export const browserClearMessage = z.object({ browserClear: z.string().regex(/^persist:miolo-(_home|[a-z0-9][a-z0-9-]*)$/u) });

export const browserClosingMessage = z.object({ browserClosing: z.literal(true) });

export const BROWSER_CDP_EVENT = 'miolo-browser-cdp';

export const BROWSER_LINK_EVENT = 'miolo-browser-link';

export const browserCdpMessage = z.object({
  browserCdp: z.object({
    id: z.string(),
    webviewId: z.number().int().positive(),
    method: z.string().regex(/^(Runtime|Input|DOM|Page|Emulation)\.[A-Za-z]+$/u),
    params: z.record(z.string(), z.unknown()).default({}),
  }),
});

export const browserCdpAnswer = z.object({
  id: z.string(),
  result: z.unknown().nullable(),
  error: z.string().nullable(),
});

export const browserAction = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('open'),
    address: z.string().min(1),
    newTab: z.boolean().default(false),
  }),
  z.object({ action: z.literal('tabs') }),
  z.object({ action: z.literal('close') }),
  z.object({ action: z.literal('read') }),
  z.object({ action: z.literal('shot') }),
  z.object({ action: z.literal('back') }),
  z.object({ action: z.literal('click'), ref: z.number().int().positive() }),
  z.object({
    action: z.literal('type'),
    ref: z.number().int().positive(),
    text: z.string(),
  }),
  z.object({ action: z.literal('press'), key: z.string().min(1) }),
  z.object({ action: z.literal('hold'), isHeld: z.boolean() }),
]);

export const browserJob = z.object({
  id: z.string(),
  instanceId: z.string(),
  botId: z.string(),
  botName: z.string(),
  tab: z.string().nullable().default(null),
  input: browserAction,
});

export const browserElement = z.object({
  ref: z.number(),
  kind: z.string(),
  label: z.string(),
  href: z.string().optional(),
});

export const browserPage = z.object({
  title: z.string(),
  address: z.string(),
  text: z.string(),
  elements: z.array(browserElement),
});

export const browserTabInfo = z.object({
  id: z.string(),
  address: z.string(),
  title: z.string(),
  isActive: z.boolean(),
  driver: z.string().nullable(),
});

export const browserShot = z.object({
  image: z.string(),
  mediaType: z.literal('image/jpeg'),
  address: z.string(),
  title: z.string(),
});

export const browserResult = z.union([
  browserPage,
  browserShot,
  z.object({ address: z.string(), tab: z.string() }),
  z.object({ tabs: z.array(browserTabInfo) }),
  z.object({ done: z.literal(true) }),
]);

export const browserAnswer = z.object({
  id: z.string(),
  result: browserResult.nullable(),
  error: z.string().nullable(),
});

export const browserScriptMessage = z.object({
  mioloJob: z.string(),
  result: browserResult.nullable(),
  error: z.string().nullable(),
});

export const browserChangeResult = z.object({ ok: z.literal(true) });

export const BROWSER_DO_EVENT = 'miolo-browser-do';

const browserDoAddress = z.string().regex(/^https?:/iu);

const browserMenuAction = z.object({ label: z.string().min(1), action: z.string().min(1) });

export const browserMenuItem = z.union([
  z.object({ separator: z.literal(true) }),
  browserMenuAction,
  z.object({ label: z.string().min(1), submenu: z.array(browserMenuAction).min(1) }),
]);

export const browserDoMessage = z.object({
  browserDo: z.discriminatedUnion('do', [
    z.object({
      do: z.literal('menu'),
      id: z.string(),
      items: z.array(browserMenuItem).min(1),
    }),
    z.object({
      do: z.literal('copyText'),
      id: z.string(),
      text: z.string(),
    }),
    z.object({ do: z.literal('readText'), id: z.string() }),
    z.object({
      do: z.literal('saveImage'),
      id: z.string(),
      url: browserDoAddress,
    }),
    z.object({
      do: z.literal('fetchImage'),
      id: z.string(),
      url: browserDoAddress,
    }),
    z.object({
      do: z.literal('copyImage'),
      id: z.string(),
      png: z.string().min(1),
    }),
  ]),
});

export const browserDoAnswer = z.object({ id: z.string(), value: z.string().nullable() });

export type BrowserClearMessage = z.infer<typeof browserClearMessage>;
export type BrowserClosingMessage = z.infer<typeof browserClosingMessage>;
export type BrowserCdpMessage = z.infer<typeof browserCdpMessage>;
export type BrowserCdpAnswer = z.infer<typeof browserCdpAnswer>;
export type BrowserAction = z.infer<typeof browserAction>;
export type BrowserJob = z.infer<typeof browserJob>;
export type BrowserElement = z.infer<typeof browserElement>;
export type BrowserPage = z.infer<typeof browserPage>;
export type BrowserShot = z.infer<typeof browserShot>;
export type BrowserResult = z.infer<typeof browserResult>;
export type BrowserAnswer = z.infer<typeof browserAnswer>;
export type BrowserMenuItem = z.infer<typeof browserMenuItem>;
export type BrowserDoMessage = z.infer<typeof browserDoMessage>;
export type BrowserDoAnswer = z.infer<typeof browserDoAnswer>;
