import { z } from 'zod';
import { loginOffer } from './login.types';

export const BROWSER_PARTITION_PREFIX = 'persist:miolo-';

export const browserClearMessage = z.object({ browserClear: z.string().regex(/^persist:miolo-(_home|[a-z0-9][a-z0-9-]*)$/u) });

export const BROWSER_LINK_EVENT = 'miolo-browser-link';

export const browserCdpMessage = z.object({
  browserCdp: z.object({
    webviewId: z.number().int().positive(),
    method: z.string().regex(/^(Runtime|Input|DOM|Page|Emulation)\.[A-Za-z]+$/u),
    params: z.record(z.string(), z.unknown()).default({}),
  }),
});

export const browserCdpAnswer = z.object({
  result: z.unknown().nullable(),
  error: z.string().nullable(),
});

export const BROWSER_TAB_EVENT = 'miolo-browser-tab';

export const browserTabEvent = z.object({
  webviewId: z.number().int().positive(),
  tab: z.discriminatedUnion('do', [
    z.object({ do: z.literal('open'), url: z.string() }),
    z.object({
      do: z.literal('key'),
      type: z.enum(['keydown', 'keyup']),
      key: z.string().max(32),
      metaKey: z.boolean(),
      ctrlKey: z.boolean(),
      shiftKey: z.boolean(),
      altKey: z.boolean(),
    }),
    z.object({
      do: z.literal('download'),
      state: z.enum(['saving', 'saved', 'failed']),
      name: z.string(),
    }),
    z.object({ do: z.literal('login'), offer: loginOffer.nullable() }),
  ]),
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

export const browserChangeResult = z.object({ ok: z.literal(true) });

const browserMenuAction = z.object({ label: z.string().min(1), action: z.string().min(1) });

export const browserMenuItem = z.union([
  z.object({ separator: z.literal(true) }),
  browserMenuAction,
  z.object({ label: z.string().min(1), submenu: z.array(browserMenuAction).min(1) }),
]);

export const browserDoMessage = z.object({
  browserDo: z.discriminatedUnion('do', [
    z.object({ do: z.literal('menu'), items: z.array(browserMenuItem).min(1) }),
    z.object({ do: z.literal('copyText'), text: z.string() }),
    z.object({
      do: z.literal('copyImage'),
      webviewId: z.number().int().positive(),
      x: z.number().int(),
      y: z.number().int(),
    }),
  ]),
});

export type BrowserCdpMessage = z.infer<typeof browserCdpMessage>;
export type BrowserCdpAnswer = z.infer<typeof browserCdpAnswer>;
export type BrowserTabEvent = z.infer<typeof browserTabEvent>;
export type BrowserAction = z.infer<typeof browserAction>;
export type BrowserJob = z.infer<typeof browserJob>;
export type BrowserElement = z.infer<typeof browserElement>;
export type BrowserPage = z.infer<typeof browserPage>;
export type BrowserShot = z.infer<typeof browserShot>;
export type BrowserResult = z.infer<typeof browserResult>;
export type BrowserAnswer = z.infer<typeof browserAnswer>;
export type BrowserMenuItem = z.infer<typeof browserMenuItem>;
export type BrowserDoMessage = z.infer<typeof browserDoMessage>;
