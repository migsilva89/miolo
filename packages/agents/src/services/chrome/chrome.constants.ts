export const CHROME_PREFIX = 'chrome_';

export const CHROME_SESSION = 'miolo';

export const CHROME_CALL_MS = 60_000;

export const CHROME_TEXT_MAX = 20_000;

export const CHROME_SETUP = 'Open Chrome, go to chrome://inspect/#remote-debugging and allow remote debugging for this browser, then try again.';

export const CHROME_MISSING = 'Using the owner\'s Chrome is on for you, but the agent-browser program is not installed on this computer. If the owner asks for their Chrome, tell them to install it (npm install -g agent-browser) and to restart Miolo.';

export const CHROME_PROMPT = [
  '# The owner\'s Chrome',
  'Your chrome_* tools drive the owner\'s own Chrome on this computer, with their logins. Use them only when the owner asks for their Chrome or the browser on their computer; for everything else use your browser_* tools in the Web pane.',
  'Call chrome_read to see a page: it returns the page with numbered references like @e3; pass one to chrome_click, chrome_type or chrome_choose, then read again. Open pages in a new tab unless the owner asks otherwise, so their own tabs stay as they were.',
  `Every action that changes a page asks the owner first. Never type passwords or other secrets; when a page needs a sign-in or a check, tell the owner and wait. If Chrome cannot be reached, tell the owner: ${CHROME_SETUP}`,
].join('\n');
