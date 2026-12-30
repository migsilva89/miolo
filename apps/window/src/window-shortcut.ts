import { globalShortcut } from 'electron';

export interface WindowShortcutState {
  held: string | null;
  tried: string | null;
}

function windowShortcutTake(keys: string, press: () => void): boolean {
  try {
    return globalShortcut.register(keys, press);
  } catch {
    // Electron throws on a combination it cannot read.
    return false;
  }
}

// A shortcut that works while any app is in front. Each value is tried once: one the system refuses is not tried again
// until the setting changes.
export function windowShortcutSet(state: WindowShortcutState, wanted: string | null, press: () => void, owner: string): void {
  if (wanted === state.tried) {
    return;
  }

  state.tried = wanted;

  if (state.held) {
    globalShortcut.unregister(state.held);
  }

  state.held = wanted !== null && windowShortcutTake(wanted, press) ? wanted : null;

  if (wanted !== null && state.held === null) {
    console.error(`[window] The ${owner}'s shortcut ${wanted} could not be registered`);
  }
}
