import { defineDoc } from '@earendil-works/pi-durable';
import type { BrowserTakeoverDocument } from '../../types/browser.types';

export const BROWSER_JOB_TIMEOUT_MS = 30_000;

export const BROWSER_TEXT_MAX = 20_000;

export const BROWSER_SHOT_TOOL = 'browser_screenshot';

export const BROWSER_SHOT_SIDE_MAX = 2048;

export const BROWSER_TAKEOVER_TIMEOUT_MS = 30 * 60_000;

export const BROWSER_TAKEOVER_CONTINUE = 'Continue';

export const browserTakeoverDocument = defineDoc<BrowserTakeoverDocument>({
  kind: 'miolo.browser-takeover',
  version: 1,
  scope: 'task',
  initial: () => ({ takeover: null }),
  checkpointWhen: () => false,
});

export const BROWSER_NO_WINDOW = 'The browser lives in Miolo\'s window, which is not open. Ask the owner to open Miolo, then try again.';

export const BROWSER_PROMPT = [
  '# Browser',
  'You have a web browser: the one in your space\'s Web pane, shared with the owner and signed in to their accounts. It is slow and costly, so use it when the owner asks for it, to read a page you found (only reading, never sending, buying or changing anything unasked), or when no other tool, skill or command of yours can get the answer (your space\'s own tools come first).',
  'When you do, use the browser_* tools rather than starting another browser (chrome_* tools, if you have them, are only for when the owner asks for their own Chrome). Call browser_read to see a page: it returns the text and a numbered list of its links, buttons and fields. Pass an element\'s number (ref) to browser_click or browser_type, then read again to see what changed. When the look of a page matters (layout, images, charts, a design to check), browser_screenshot shows you a picture of it.',
  'browser_open opens a tab of your own, so the page the owner is looking at stays as it was; the other tools use that tab unless you name one from browser_tabs. Keep to one tab of your own: open the next page in it with newTab: false rather than a new tab each time. Leave it open when you finish, so the owner can look at what you saw; close only a tab you no longer need in the middle of a task.',
  'While you browse, the owner sees your page in a small live view. When the owner asks to open or see the browser or a page, call browser_open with show: true (with the page, or the home page when they name none), which opens the Web pane beside your chat; never say you cannot show it.',
  'Some pages need a person: signing in, a CAPTCHA or other human check, a passkey, a payment, picking an account. Do not end your turn there; call browser_takeover on that tab. The owner gets a card, you wait until they press Continue, then read the page again and go on. When the owner has a password saved for the site, the card lets them sign in with one press, and you never see it. Never ask for a password in the chat. A routine run has nobody to hand the tab to, so browser_takeover returns straight away: report what the page needs and stop.',
  'The owner may already be signed in to a service in one of the open tabs, so check browser_tabs before you decide you cannot reach it.',
  'To search the web, call web_search instead of opening a search page. Before you search for a site the owner uses, look in your space\'s bookmarks (browser_bookmarks); brain_search also finds the bookmarks of other spaces, which you may open in your own browser. Add a bookmark with browser_bookmark_add only when the owner wants it kept.',
].join('\n');
