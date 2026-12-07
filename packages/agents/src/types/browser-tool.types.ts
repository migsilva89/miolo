import { Type } from 'typebox';
import { z } from 'zod';
import type { BrowserService } from '../services/browser/browser.service';
import type { BotQuestion } from '@miolo/contracts';

const browserToolTab = z.string().optional().describe('The tab to use, by its id from browser_tabs or browser_open; leave it out for the tab you opened last');

export const browserToolOpen = z.object({
  address: z.string().min(1).describe('The address to open, such as https://example.com'),
  newTab: z.boolean().default(true).describe('Open it in a new tab of your own (the default), so the owner\'s page stays; false to reuse your current tab'),
  show: z.boolean().default(false).describe('true only when the owner asked to see the browser or this page: it opens the Web pane beside the chat. Leave it false when you browse for your own work; the owner then sees you in a small live view.'),
}).strict();

export const browserToolNone = z.object({ tab: browserToolTab }).strict();
const browserToolList = z.object({}).strict();
export const browserToolClick = z.object({ ref: z.number().int().positive().describe('The element number from browser_read'), tab: browserToolTab }).strict();

export const browserToolType = z.object({
  ref: z.number().int().positive().describe('The field number from browser_read'),
  text: z.string(),
  tab: browserToolTab,
}).strict();

export const browserToolPress = z.object({ key: z.string().min(1).describe('A key name, such as Enter, Tab, Escape or ArrowDown'), tab: browserToolTab }).strict();

export const browserToolTakeover = z.object({
  reason: z.string().min(1).max(500).describe('What the owner should do, in a short sentence, such as "Sign in to your bank" or "Solve the check on this page"'),
  tab: browserToolTab,
}).strict();

export const browserToolOpenParameters = Type.Unsafe<z.input<typeof browserToolOpen>>(z.toJSONSchema(browserToolOpen, { io: 'input' }));
export const browserToolNoneParameters = Type.Unsafe<z.infer<typeof browserToolNone>>(z.toJSONSchema(browserToolNone, { io: 'input' }));
export const browserToolListParameters = Type.Unsafe<z.infer<typeof browserToolList>>(z.toJSONSchema(browserToolList));
export const browserToolClickParameters = Type.Unsafe<z.infer<typeof browserToolClick>>(z.toJSONSchema(browserToolClick));
export const browserToolTypeParameters = Type.Unsafe<z.infer<typeof browserToolType>>(z.toJSONSchema(browserToolType));
export const browserToolPressParameters = Type.Unsafe<z.infer<typeof browserToolPress>>(z.toJSONSchema(browserToolPress));
export const browserToolTakeoverParameters = Type.Unsafe<z.infer<typeof browserToolTakeover>>(z.toJSONSchema(browserToolTakeover));

export interface BrowserToolDeps {
  browser: BrowserService;
  dir: string;
  instanceId: string;
  botId: string;
  botName: string;
  ask: (shown: { question: BotQuestion; conversationId: number; cancel: () => Promise<void> }) => void;
  hide: (questionId: number) => void;
}
