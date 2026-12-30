import { z } from 'zod';
import type * as ContractsTypes from '@miolo/contracts';

export interface BrowserTag extends HTMLElement {
  webviewId: number | null;
  hidden: boolean;
  goBack: () => void;
  goForward: () => void;
  reload: () => void;
  loadURL: (url: string) => void;
  toggleHidden: (hidden?: boolean) => void;
  togglePassthrough: (passthrough?: boolean) => void;
  executeJavascript: (js: string) => void;
  findInPage: (text: string, options?: { forward?: boolean; matchCase?: boolean }) => void;
  stopFindInPage: () => void;
  syncDimensions: (force?: boolean) => void;
  on: (event: BrowserTagEvent, listener: (event: CustomEvent) => void) => void;
  off: (event: BrowserTagEvent, listener: (event: CustomEvent) => void) => void;
}

export type BrowserTagEvent = 'did-navigate' | 'did-navigate-in-page' | 'did-commit-navigation' | 'new-window-open' | 'host-message' | 'download-started' | 'download-completed' | 'download-failed';

export interface BrowserTabUser {
  botId: string;
  name: string;
}

export interface BrowserTab {
  id: string;
  tag: BrowserTag;
  isVisible: boolean;
  isPassthrough: boolean;
  address: string;
  title: string;
  driver: (BrowserTabUser & { until: number }) | null;
  user: BrowserTabUser | null;
  holder: BrowserTabUser | null;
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

export const browserTitleMessage = z.object({ mioloTitle: z.string() });

export const browserCloseMessage = z.object({ mioloClose: z.literal(true) });

export const browserMenuMessage = z.object({
  mioloMenu: z.object({
    link: z.string().max(8192),
    image: z.string().max(8192),
    selection: z.string().max(100_000),
    isEditable: z.boolean(),
  }),
});

const browserFindMessage = z.object({ mioloFind: z.literal(true) });

const browserKeyMessage = z.object({
  mioloKey: z.object({
    type: z.enum(['keydown', 'keyup']),
    key: z.string().max(32),
    metaKey: z.boolean(),
    ctrlKey: z.boolean(),
    shiftKey: z.boolean(),
    altKey: z.boolean(),
  }),
});

export const browserKeysMessage = z.union([
  browserFindMessage.transform(() => ({ kind: 'find' as const })),
  browserKeyMessage.transform(({ mioloKey }) => ({ kind: 'key' as const, ...mioloKey })),
]);

export type BrowserKeysMessage = z.infer<typeof browserKeysMessage>;

export type BrowserMenuClick = z.infer<typeof browserMenuMessage>['mioloMenu'];

export type BrowserDoRequest = ContractsTypes.BrowserDoMessage['browserDo'] extends infer Request ? Request extends { id: string } ? Omit<Request, 'id'> : never : never;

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

export const browserCdpLayout = z.object({
  cssVisualViewport: z.object({
    pageX: z.number(),
    pageY: z.number(),
    clientWidth: z.number().positive(),
    clientHeight: z.number().positive(),
  }),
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

export interface BrowserMaskRow {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const browserZoomSaved = z.coerce.number().int();

export const browserZoomKeyMessage = z.object({ mioloZoomKey: z.string() });

export interface BrowserOutcome {
  result: ContractsTypes.BrowserResult | null;
  error: string | null;
}

export type BrowserScriptPending = (outcome: BrowserOutcome) => void;

export const browserUsed = z.array(z.string()).catch([]);

const browserNavigationUrl = z.object({ url: z.string() }).transform(({ url }) => url);

const browserNavigationJson = z.string().startsWith('{').transform((text, context) => {
  try {
    return JSON.parse(text);
  } catch {
    context.addIssue({ code: 'custom', message: 'The navigation is not JSON' });

    return z.NEVER;
  }
}).pipe(browserNavigationUrl);

export const browserNavigation = z.union([browserNavigationJson, z.string(), browserNavigationUrl]);

type BrowserHostMessage =
  | ContractsTypes.BrowserClearMessage
  | ContractsTypes.BrowserClosingMessage
  | ContractsTypes.BrowserCdpMessage
  | ContractsTypes.BrowserDoMessage
  | ContractsTypes.SystemNoticeMessage
  | ContractsTypes.UpdateAskMessage
  | ContractsTypes.UpdateApplyMessage
  | ContractsTypes.BackupFolderAsk
  | ContractsTypes.BackupServiceRestart
  | ContractsTypes.DockMessage
  | ContractsTypes.NoteQuickMessage;

declare global {
  interface Window {
    __electrobunSendToHost?: (message: BrowserHostMessage) => void;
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

export const browserDownloadDetail = z.object({
  filename: z.string().optional(),
  fileName: z.string().optional(),
  suggestedFilename: z.string().optional(),
  path: z.string().optional(),
}).loose();

export interface BrowserDownload {
  state: 'saving' | 'saved' | 'failed';
  name: string;
}

export const browserLinkEvent = z.object({ detail: z.string().regex(/^https?:/iu) });
