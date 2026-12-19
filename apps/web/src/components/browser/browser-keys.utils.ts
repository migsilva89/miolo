import { browserFindOpen } from './browser-find.utils';
import type { BrowserKeysMessage } from '../../types/browser.types';

export function browserKeysHeard(instanceId: string, message: BrowserKeysMessage | undefined) {
  if (message?.kind === 'find') {
    browserFindOpen(instanceId);
  } else if (message?.kind === 'key') {
    window.dispatchEvent(new KeyboardEvent(message.type, message));
  }

  return message !== undefined;
}
