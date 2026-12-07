export const WEB_READ_TOOL = 'web_read';

export const WEB_READ_TIMEOUT_MS = 15_000;

export const WEB_READ_MODEL_TIMEOUT_MS = 90_000;

export const WEB_READ_BYTES_MAX = 5 * 1024 * 1024;

export const WEB_READ_REDIRECTS_MAX = 5;

export const WEB_READ_PART = 20_000;

export const WEB_READ_TEXT_MIN = 200;

export const WEB_READ_TEXT_SCRIPTED = 100;

export const WEB_READ_LOCAL = 'Refused: web_read does not read addresses on this computer or its local network.';

export const WEB_READ_KEEP_MS = 10 * 60_000;

export const WEB_READ_USER_AGENT = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';

export const WEB_READ_MODEL_PROMPT = [
  'You fetch one web page with your web fetch tool and report its readable content. Never answer from memory.',
  'Reply with a first line "Title: <the page title>", then the page\'s main text as Markdown: headings, paragraphs and lists; keep link text but leave out link addresses. Leave out menus, ads, cookie notices and footers.',
  'If the page cannot be fetched, is empty or asks to sign in, reply with only "FAILED: <why>".',
].join('\n');

export const WEB_READ_PROMPT = 'To read a page, call web_read with its address: it returns the page\'s text without opening the browser. Use the browser only when web_read says the page needs it.';
