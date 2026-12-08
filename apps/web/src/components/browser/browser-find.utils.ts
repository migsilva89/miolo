export const browserFinds = new Set<string>();

const browserFindListeners = new Set<() => void>();

function browserFindTell() {
  for (const listener of browserFindListeners) {
    listener();
  }
}

export function browserFindOpen(browserId: string) {
  browserFinds.add(browserId);
  browserFindTell();
}

export function browserFindClose(browserId: string) {
  if (browserFinds.delete(browserId)) {
    browserFindTell();
  }
}

export function browserFindWatch(listener: () => void): () => void {
  browserFindListeners.add(listener);

  return () => browserFindListeners.delete(listener);
}
