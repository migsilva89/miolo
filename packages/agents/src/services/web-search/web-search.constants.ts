export const WEB_SEARCH_TOOL = 'web_search';

export const WEB_SEARCH_DUCKDUCKGO = 'https://html.duckduckgo.com/html/?q=';

export const WEB_SEARCH_TIMEOUT_MS = 15_000;

export const WEB_SEARCH_MODEL_TIMEOUT_MS = 90_000;

export const WEB_SEARCH_SNIPPET_MAX = 300;

export const WEB_SEARCH_MODEL_PROMPT = [
  'You search the web for one question and report what you found. Use your web search tool; never answer from memory.',
  'Reply with a short answer of at most three sentences. Then a line with only "Sources:", then one line per page you used, at most {count}, each as:',
  '- <page title> | <full https address> | <one sentence on what the page says>',
].join('\n');

export const WEB_SEARCH_PROMPT = [
  '# Web search',
  'To look something up on the web, call web_search: it returns titles, addresses and snippets, and sometimes a short answer. Never open a search engine page in the browser by hand.',
  'Name the addresses you rely on in your reply. Read a result with web_read when its snippet is not enough.',
].join('\n');

export const WEB_SEARCH_NOTHING = 'No web search is available to you: the owner can add a Brave Search or Tavily key in Settings → AI → Web search, or turn your browser on and open Miolo\'s window.';
