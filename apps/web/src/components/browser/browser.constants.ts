export const BROWSER_TAG = 'electrobun-webview';

export const BROWSER_RENDERER = navigator.userAgent.includes('Mac') ? 'cef' : 'native';

const BROWSER_PRELOAD_CLOSE = 'window.close = function () { if (window.__electrobunSendToHost) { window.__electrobunSendToHost({ mioloClose: true }); } };';

const BROWSER_PRELOAD_MENU = `addEventListener('contextmenu', function (event) {
  if (!window.__electrobunSendToHost) { return; }
  event.preventDefault();
  var target = event.target instanceof Element ? event.target : null;
  var link = target && target.closest('a[href]');
  var image = target && target.closest('img');
  var field = target && target.closest('input, textarea, [contenteditable]:not([contenteditable="false"])');
  var isText = !!field && !field.readOnly && !field.disabled && !(field instanceof HTMLInputElement && /^(button|checkbox|radio|submit|reset|file|image|range|color|hidden)$/.test(field.type));
  var typed = isText && typeof field.selectionStart === 'number' ? field.value.slice(field.selectionStart, field.selectionEnd) : '';
  window.__electrobunSendToHost({ mioloMenu: {
    link: link ? link.href : '',
    image: image ? (image.currentSrc || image.src) : '',
    selection: typed || String(getSelection() || ''),
    isEditable: isText,
  } });
}, true);`;

const BROWSER_PRELOAD_FIND = `addEventListener('keydown', function (event) {
  if (window.__electrobunSendToHost && (event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'f') {
    event.preventDefault();
    window.__electrobunSendToHost({ mioloFind: true });
  }
}, true);`;

const BROWSER_PRELOAD_SPACE_KEYS = `function mioloKeySend(event) {
  window.__electrobunSendToHost({ mioloKey: { type: event.type, key: event.key, metaKey: event.metaKey, ctrlKey: event.ctrlKey, shiftKey: event.shiftKey, altKey: event.altKey } });
}
addEventListener('keydown', function (event) {
  var isMac = navigator.userAgent.indexOf('Mac') !== -1;
  var isHeld = isMac ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey;
  var isDigit = isHeld && !event.altKey && !event.shiftKey && /^[1-9]$/.test(event.key);
  var isSwitch = event.ctrlKey && event.key === 'Tab' && !event.metaKey && !event.altKey;
  if (window.__electrobunSendToHost && (isDigit || isSwitch)) {
    event.preventDefault();
    mioloKeySend(event);
  }
}, true);
addEventListener('keyup', function (event) {
  if (window.__electrobunSendToHost && event.key === 'Control') {
    mioloKeySend(event);
  }
}, true);`;

export const BROWSER_PRELOAD = `${BROWSER_PRELOAD_CLOSE}\n${BROWSER_PRELOAD_MENU}\n${BROWSER_PRELOAD_FIND}\n${BROWSER_PRELOAD_SPACE_KEYS}`;

export const BROWSER_WARM_TRY_MS = 600;

export const BROWSER_WARM_TRIES = 5;

export const BROWSER_CLOSE_AFTER_MS = 100;

export const BROWSER_USED_KEY = 'miolo.browser.used';

export const BROWSER_SEARCH = 'https://duckduckgo.com/?q=';

export const BROWSER_SEARCHES = [
  { host: /(^|\.)google\./u, search: 'https://www.google.com/search?q=' },
  { host: /(^|\.)bing\.com$/u, search: 'https://www.bing.com/search?q=' },
  { host: /(^|\.)ecosia\.org$/u, search: 'https://www.ecosia.org/search?q=' },
  { host: /(^|\.)search\.brave\.com$/u, search: 'https://search.brave.com/search?q=' },
  { host: /(^|\.)startpage\.com$/u, search: 'https://www.startpage.com/do/search?q=' },
] as const;

export const BROWSER_MASKS = '[data-browser-mask-part]';

export const BROWSER_MASK_TARGETS = '[data-radix-popper-content-wrapper]:has([data-state$="open"]), [data-browser-mask]';

export const BROWSER_MASK_DIALOGS = '[role="dialog"][data-state="open"]:not([data-browser-mask]), [role="alertdialog"][data-state="open"]:not([data-browser-mask])';

export const BROWSER_MASK_POPPER = '[data-radix-popper-content-wrapper]';

export const BROWSER_MASK_ROW = 0.5;

export const BROWSER_MASK_INSET = 0.25;

export const BROWSER_BLANK = '<html><body style="margin:0;background:#151515"></body></html>';

export const BROWSER_HOME = '_home';

export const BROWSER_SCRIPT_ELEMENTS = 'a[href], button, input:not([type="hidden"]), textarea, select, [role="button"], [role="link"], [role="tab"], [role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"], [role="checkbox"], [role="radio"], [role="switch"], [role="combobox"], [role="option"], summary, [contenteditable="true"]';

export const BROWSER_SCRIPT_TEXT_MAX = 3000;

export const BROWSER_SCRIPT_ELEMENTS_MAX = 120;

export const BROWSER_SCRIPT_HREF_MAX = 600;

export const BROWSER_SCRIPT_TIMEOUT_MS = 20_000;

export const BROWSER_SETTLE_MS = 800;

export const BROWSER_DRIVER_MS = 15_000;

export const BROWSER_FLOAT_ZOOM = 50;

export const BROWSER_ZOOM_AFTER_MS = [300, 1_500];

export const BROWSER_ZOOM_STEPS = [50, 67, 75, 80, 90, 100, 110, 125, 150, 175, 200];

export const BROWSER_ZOOM_DEFAULT = 90;

export const BROWSER_ZOOM_KEYS = ['-', '=', '+', '0'];

export const BROWSER_ZOOM_TOAST_MS = 900;

export const BROWSER_AWAY = { left: '-10000px', top: '-10000px', width: '1px', height: '1px' };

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

export const BROWSER_CDP_UNAVAILABLE = 'unavailable';

export const BROWSER_CDP_FRAME = 'Promise.race([new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))), new Promise((done) => setTimeout(done, 500))])';

export const BROWSER_CDP_VIEWPORT = {
  width: 1280,
  height: 800,
  deviceScaleFactor: 0,
  mobile: false,
};

export const BROWSER_CDP_NOT_CEF = 'not-a-cef-view';

export const BROWSER_CDP_SHOT_QUALITY = 80;

export const BROWSER_SHOT_NO_BRIDGE = 'Pictures of a page work only on macOS for now; read the page with browser_read instead.';

export const BROWSER_CDP_ODD = 'The page answered in an unexpected form; read it again.';

export const BROWSER_CDP_QUEUE_MS = 25_000;

export const BROWSER_CDP_SELECT_ALL = navigator.userAgent.includes('Mac') ? 4 : 2;

export const BROWSER_DOWNLOAD_SHOWN_MS = 8000;

export const BROWSER_BOT_IDLE_MS = 10 * 60_000;
