import { readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

const WINDOW_CLONES_OWNER = /^app\.miolo\.window(?:\..+)?\.code_sign_clone$/u;

// macOS: until MacAppCodeSignClone was turned off (electrobun.config.ts), Chromium cloned the whole app into
// /var/folders/…/X/<identifier>.code_sign_clone at every launch and removed it only on a clean exit, so force-quits,
// crashes, dev rebuilds and smoke copies (app.miolo.window.smokeNNNN) left gigabytes there until the next reboot. The
// clone only guards an app whose bundle is replaced while it runs, which Miolo's updater never does, so every one of
// them goes, in the background, at each start.
export async function windowClonesClear(): Promise<void> {
  if (process.platform !== 'darwin') {
    return;
  }

  const root = join(dirname(tmpdir()), 'X');
  const owners = (await readdir(root).catch(() => [])).filter((name) => WINDOW_CLONES_OWNER.test(name));

  await Promise.all(owners.map(async (owner) => rm(join(root, owner), { recursive: true, force: true })));
}
