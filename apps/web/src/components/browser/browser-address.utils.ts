import { BROWSER_SEARCH, BROWSER_SEARCHES } from './browser.constants';

const browserAddressHome = { search: BROWSER_SEARCH };

export function browserAddressSearchFrom(home: string) {
  const host = URL.canParse(home) ? new URL(home).hostname : '';

  browserAddressHome.search = BROWSER_SEARCHES.find((engine) => engine.host.test(host))?.search ?? BROWSER_SEARCH;
}

export function browserAddress(typed: string): string {
  const text = typed.trim();

  if (/^https?:\/\//iu.test(text)) {
    return text;
  }

  if (!/\s/u.test(text) && /^[^./]+(\.[^./]+)+(\/.*)?$/u.test(text)) {
    return `https://${text}`;
  }

  return `${browserAddressHome.search}${encodeURIComponent(text)}`;
}

export function browserAddressHost(address: string): string {
  return URL.canParse(address) ? new URL(address).host : 'New tab';
}
