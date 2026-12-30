import { z } from 'zod';
import type * as ContractsTypes from '@miolo/contracts';

export interface BrowserTag extends HTMLElement {
  getWebContentsId: () => number;
  canGoBack: () => boolean;
  canGoForward: () => boolean;
  goBack: () => void;
  goForward: () => void;
  reload: () => void;
  stop: () => void;
  copy: () => void;
  cut: () => void;
  paste: () => void;
  selectAll: () => void;
  replaceMisspelling: (word: string) => void;
  downloadURL: (url: string) => void;
  findInPage: (text: string, options?: { forward?: boolean; findNext?: boolean }) => number;
  stopFindInPage: (action: 'clearSelection' | 'keepSelection') => void;
  getZoomFactor: () => number;
  setZoomFactor: (factor: number) => void;
}

export interface BrowserTabUser {
  botId: string;
  name: string;
}

export interface BrowserTab {
  id: string;
  tag: BrowserTag;
  isVisible: boolean;
  isLoading: boolean;
  address: string;
  title: string;
  icon: string | null;
  problem: string | null;
  stagedUntil: number;
  driver: (BrowserTabUser & { until: number }) | null;
  user: BrowserTabUser | null;
  holder: BrowserTabUser | null;
  login: ContractsTypes.LoginOffer | null;
}

export interface BrowserTabFound {
  entry: BrowserEntry;
  tab: BrowserTab;
}

export interface BrowserEntry {
  instanceId: string;
  tabs: BrowserTab[];
  active: string;
  slot: HTMLElement | null;
  shown: string | null;
  floatClosed: Pick<BrowserTab, 'holder'> | null;
  frame: number;
  version: number;
  listeners: Set<() => void>;
}

export const browserSaved = z.object({
  tabs: z.array(z.object({ id: z.string(), address: z.string() })).min(1),
  active: z.string(),
});

export type BrowserSaved = z.infer<typeof browserSaved>;

export const browserMenuEvent = z.object({
  params: z.object({
    x: z.number(),
    y: z.number(),
    linkURL: z.string(),
    srcURL: z.string(),
    mediaType: z.string(),
    selectionText: z.string(),
    isEditable: z.boolean(),
    dictionarySuggestions: z.array(z.string()).catch([]),
  }),
});

export type BrowserMenuClick = z.infer<typeof browserMenuEvent>['params'];

export const browserNavigateEvent = z.object({ url: z.string(), isMainFrame: z.boolean().default(true) });

export const browserTitleEvent = z.object({ title: z.string() });

export const browserIconEvent = z.object({ favicons: z.array(z.string()) });

export const browserFailEvent = z.object({
  errorCode: z.number(),
  validatedURL: z.string(),
  isMainFrame: z.boolean(),
});

export const browserFoundEvent = z.object({ result: z.object({ activeMatchOrdinal: z.number(), matches: z.number() }) });

export interface BrowserEventsActions {
  open: (address: string) => void;
  close: () => void;
  login: (offer: ContractsTypes.LoginOffer | null) => void;
}

export type BrowserEventsKey = Extract<ContractsTypes.BrowserTabEvent['tab'], { do: 'key' }>;

export interface BrowserMenuBot {
  id: string;
  name: string;
}

export interface BrowserMenuAsk {
  bots: BrowserMenuBot[];
  onAsk: (botId: string, text: string) => void;
}

export const browserCdpEvaluated = z.object({
  result: z.object({ value: z.unknown().optional() }),
  exceptionDetails: z.object({ exception: z.object({ description: z.string().optional() }).optional(), text: z.string() }).optional(),
});

export const browserCdpShotData = z.object({ data: z.string().min(1) });

export const browserCdpShotAbout = z.object({ address: z.string(), title: z.string() });

export const browserCdpTarget = z.object({
  x: z.number(),
  y: z.number(),
  isHit: z.boolean(),
  isSelect: z.boolean(),
  options: z.array(z.string()),
});

export interface BrowserCdpStep {
  value: ContractsTypes.BrowserCdpAnswer['result'];
  error: string | null;
}

export type BrowserCdpParams = ContractsTypes.BrowserCdpMessage['browserCdp']['params'];

export const browserZoomSaved = z.coerce.number().int();

export interface BrowserOutcome {
  result: ContractsTypes.BrowserResult | null;
  error: string | null;
}

export const browserUsed = z.array(z.string()).catch([]);

declare global {
  interface Window {
    mioloWindow?: ContractsTypes.WindowBridge;
  }
}

export interface BrowserFloatSpot {
  right: number;
  top: number;
}

export interface BrowserFloatDrag {
  x: number;
  y: number;
  from: BrowserFloatSpot;
  room: BrowserFloatSpot;
}

export interface BrowserDownload {
  state: 'saving' | 'saved' | 'failed';
  name: string;
}

export const browserLinkEvent = z.object({ detail: z.string().regex(/^https?:/iu) });
