import { z } from 'zod';
import { browserCdpMessage, browserClearMessage, browserDoMessage } from './browser.types';
import { dockMessage } from './dock.types';
import { loginMessage } from './login.types';
import { noteQuickMessage } from './note.types';
import { systemNoticeMessage } from './system.types';
import type { BrowserCdpAnswer } from './browser.types';
import type { LoginList } from './login.types';

export const windowMessage = z.union([
  browserCdpMessage,
  browserClearMessage,
  browserDoMessage,
  dockMessage,
  loginMessage,
  noteQuickMessage,
  systemNoticeMessage,
  z.object({ folderAsk: z.literal(true) }),
  z.object({ serviceRestart: z.literal(true) }),
  z.object({ updateAsk: z.literal(true) }),
  z.object({ updateApply: z.literal(true) }),
]);

export type WindowMessage = z.input<typeof windowMessage>;

export const windowText = z.string().nullable().catch(null);

export type WindowAnswer = BrowserCdpAnswer | LoginList | string | null;

export interface WindowBridge {
  tell: (message: WindowMessage) => Promise<WindowAnswer>;
}
