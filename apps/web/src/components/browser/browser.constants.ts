export const BROWSER_BLANK = 'about:blank';

export const BROWSER_DESK = { width: 1280, height: 800 };

export const BROWSER_USED_KEY = 'miolo.browser.used';

export const BROWSER_SEARCH = 'https://duckduckgo.com/?q=';

export const BROWSER_SEARCHES = [
  { host: /(^|\.)google\./u, search: 'https://www.google.com/search?q=' },
  { host: /(^|\.)bing\.com$/u, search: 'https://www.bing.com/search?q=' },
  { host: /(^|\.)ecosia\.org$/u, search: 'https://www.ecosia.org/search?q=' },
  { host: /(^|\.)search\.brave\.com$/u, search: 'https://search.brave.com/search?q=' },
  { host: /(^|\.)startpage\.com$/u, search: 'https://www.startpage.com/do/search?q=' },
] as const;

export const BROWSER_FAIL_STOPPED = -3;

export const BROWSER_HOME = '_home';

export const BROWSER_SCRIPT_ELEMENTS = 'a[href], button, input:not([type="hidden"]), textarea, select, [role="button"], [role="link"], [role="tab"], [role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"], [role="checkbox"], [role="radio"], [role="switch"], [role="combobox"], [role="option"], summary, [contenteditable="true"]';

export const BROWSER_SCRIPT_TEXT_MAX = 3000;

export const BROWSER_SCRIPT_ELEMENTS_MAX = 120;

export const BROWSER_SCRIPT_HREF_MAX = 600;

export const BROWSER_SCRIPT_TIMEOUT_MS = 20_000;

export const BROWSER_SETTLE_MS = 800;

export const BROWSER_DRIVER_MS = 15_000;

export const BROWSER_STAGED_MS = 60_000;

export const BROWSER_ZOOM_STEPS = [50, 67, 75, 80, 90, 100, 110, 125, 150, 175, 200];

export const BROWSER_ZOOM_DEFAULT = 90;

export const BROWSER_ZOOM_KEYS = ['-', '=', '+', '0'];

export const BROWSER_ZOOM_TOAST_MS = 900;

export const BROWSER_HELD = 'The owner holds this tab right now, to sign in or solve a check. Wait until they are done, or use another tab.';

export const BROWSER_FLOAT_MARGIN = 16;

export const BROWSER_FLOAT_TOP = 72;

export const BROWSER_CDP_KEYS = new Map<string, { code: string; keyCode: number; text?: string }>([
  ['Enter', { code: 'Enter', keyCode: 13, text: '\r' }],
  ['Tab', { code: 'Tab', keyCode: 9 }],
  ['Escape', { code: 'Escape', keyCode: 27 }],
  ['Backspace', { code: 'Backspace', keyCode: 8 }],
  ['Delete', { code: 'Delete', keyCode: 46 }],
  ['ArrowUp', { code: 'ArrowUp', keyCode: 38 }],
  ['ArrowDown', { code: 'ArrowDown', keyCode: 40 }],
  ['ArrowLeft', { code: 'ArrowLeft', keyCode: 37 }],
  ['ArrowRight', { code: 'ArrowRight', keyCode: 39 }],
  ['Home', { code: 'Home', keyCode: 36 }],
  ['End', { code: 'End', keyCode: 35 }],
  ['PageUp', { code: 'PageUp', keyCode: 33 }],
  ['PageDown', { code: 'PageDown', keyCode: 34 }],
  [' ', { code: 'Space', keyCode: 32, text: ' ' }],
]);

export const BROWSER_CDP_FRAME = 'Promise.race([new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))), new Promise((done) => setTimeout(done, 500))])';

export const BROWSER_CDP_SHOT_QUALITY = 80;

export const BROWSER_CDP_ODD = 'The page answered in an unexpected form; read it again.';

export const BROWSER_CDP_QUEUE_MS = 25_000;

export const BROWSER_CDP_SELECT_ALL = navigator.userAgent.includes('Mac') ? 4 : 2;

export const BROWSER_DOWNLOAD_SHOWN_MS = 8000;

export const BROWSER_BOT_IDLE_MS = 10 * 60_000;
