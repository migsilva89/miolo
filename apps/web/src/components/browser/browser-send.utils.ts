import type * as BrowserTypes from '../../types/browser.types';

export function browserSendScript(tag: BrowserTypes.BrowserTag): string {
  const event = `JSON.stringify({ id: 'webviewEvent', type: 'message', payload: { id: ${tag.webviewId}, eventName: 'host-message', detail: JSON.stringify(message) } })`;

  return `((message) => window.__electrobunSendToHost ? window.__electrobunSendToHost(message) : setTimeout(() => window.__electrobunEventBridge?.postMessage(${event})))`;
}
