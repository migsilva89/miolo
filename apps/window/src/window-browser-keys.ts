import type { BrowserTabEvent } from '@miolo/contracts';
import type { Input } from 'electron';

type WindowBrowserKey = Omit<Extract<BrowserTabEvent['tab'], { do: 'key' }>, 'do'>;

// Shortcuts that belong to Miolo even while a page inside the browser has the keyboard: find, zoom, tabs, reload,
// history, the address bar and the space switcher. Every other key stays with the page.
const WINDOW_BROWSER_KEYS = /^(?:[1-9fkltwr0=+[\]-])$/u;

export function windowBrowserKey(input: Input): WindowBrowserKey | null {
  const isHeld = process.platform === 'darwin' ? input.meta && !input.control : input.control && !input.meta;
  const isOurs = isHeld && !input.alt && WINDOW_BROWSER_KEYS.test(input.key.toLowerCase());
  const isSwitch = input.control && !input.meta && !input.alt && input.key === 'Tab';
  const isDown = input.type === 'keyDown' && (isOurs || isSwitch);

  if (!isDown && !(input.type === 'keyUp' && input.key === 'Control')) {
    return null;
  }

  return {
    type: isDown ? 'keydown' : 'keyup',
    key: input.key,
    metaKey: input.meta,
    ctrlKey: input.control,
    shiftKey: input.shift,
    altKey: input.alt,
  };
}
