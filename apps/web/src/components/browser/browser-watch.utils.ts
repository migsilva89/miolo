const browserWatchers = new Set<() => void>();

const browserWatchClock = { version: 0 };

export function browserWatchTell() {
  browserWatchClock.version += 1;

  for (const watcher of browserWatchers) {
    watcher();
  }
}

export function browserWatch(onChange: () => void): () => void {
  browserWatchers.add(onChange);

  return () => browserWatchers.delete(onChange);
}

export function browserWatchVersion(): number {
  return browserWatchClock.version;
}
