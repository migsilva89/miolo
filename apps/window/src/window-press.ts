import type { InputEvent, WebContents } from 'electron';

// How long a click or a key counts for what a page does with it, as in other browsers.
const WINDOW_PRESS_MS = 5000;

const windowPresses = new WeakMap<WebContents, number>();

export function windowPressIs(input: InputEvent): boolean {
  return input.type === 'mouseUp' || input.type === 'mouseDown' || input.type === 'keyDown' || input.type === 'rawKeyDown';
}

// Real input only: a click a page's own code makes up never comes through here.
export function windowPressWatch(contents: WebContents): void {
  contents.on('input-event', (_event, input) => {
    if (windowPressIs(input)) {
      windowPresses.set(contents, Date.now());
    }
  });
}

// One press opens one window.
export function windowPressTake(contents: WebContents): boolean {
  const at = windowPresses.get(contents) ?? 0;

  windowPresses.delete(contents);

  return Date.now() - at < WINDOW_PRESS_MS;
}
