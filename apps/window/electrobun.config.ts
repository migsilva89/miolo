import { UPDATE_RELEASES_REPOSITORY } from '@miolo/contracts';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { z } from 'zod';
import type { ElectrobunConfig } from 'electrobun';

const WINDOW_SERVICE_PATH = join('apps', 'service', 'src', 'main.ts');

function windowServiceEntry(from: string): string {
  const candidate = join(from, WINDOW_SERVICE_PATH);

  if (existsSync(candidate)) {
    return candidate;
  }

  if (dirname(from) === from) {
    throw new Error(`No ${WINDOW_SERVICE_PATH} above ${process.cwd()}`);
  }

  return windowServiceEntry(dirname(from));
}

// Icon Composer's .icon needs actool, which only full Xcode ships; the .iconset needs only the
// Command Line Tools' iconutil. Both are drawn from the same artwork.
function macIcons(): string {
  const hasActool = process.platform === 'darwin' && spawnSync('xcrun', ['--find', 'actool']).status === 0;

  return hasActool ? 'assets/Miolo.icon' : 'assets/Miolo.iconset';
}

// A release (scripts/release-build.ts) stages the bundled service in this folder and carries it inside the app, so
// nothing points back at the checkout; any other build starts the checkout's service.
const WINDOW_RELEASE_SERVICE = process.env.MIOLO_RELEASE_SERVICE;

// The one version of Miolo; scripts/release.ts cuts releases from it.
const WINDOW_VERSION = z.object({ version: z.string() }).parse(JSON.parse(readFileSync(join(import.meta.dir, 'package.json'), 'utf8'))).version;

// The latest release is the update feed. Only a release build gets it, so a build from a checkout never replaces itself
// with a release.
const WINDOW_UPDATES = `https://github.com/${UPDATE_RELEASES_REPOSITORY}/releases/latest/download`;

export default {
  app: { name: 'Miolo', identifier: 'app.miolo.window', version: WINDOW_VERSION },
  build: {
    mainProcess: 'bun',
    bun: {
      entrypoint: 'src/main.ts',
      define: WINDOW_RELEASE_SERVICE ? {} : { 'process.env.MIOLO_SERVICE_ENTRY': JSON.stringify(windowServiceEntry(process.cwd())) },
    },
    // The tray icon (window-tray.ts): a one-colour template for the macOS menu bar, the app's own icon on Windows.
    copy: {
      ...(WINDOW_RELEASE_SERVICE ? { [WINDOW_RELEASE_SERVICE]: 'service' } : {}),
      'assets/tray/trayTemplate.png': 'tray/trayTemplate.png',
      'assets/icon.ico': 'tray/miolo.ico',
    },
    mac: {
      // Space browsers on macOS are Chromium (CEF); the Miolo page itself stays the system webview.
      bundleCEF: true,
      // A release is signed here and notarised by scripts/release-build.ts, which also makes its DMG around the stapled app.
      codesign: WINDOW_RELEASE_SERVICE !== undefined,
      createDmg: WINDOW_RELEASE_SERVICE === undefined,
      icons: macIcons(),
      // Chromium clones the whole app into /var/folders/…/X at every launch so that its own updater may replace the bundle
      // while it runs, and deletes the clone only on a clean exit; force-quits and crashes leave hundreds of MB each.
      // Miolo's updater swaps the app only after it quits, so the clone guards nothing here. The value replaces CEF's own
      // list, so its four defaults stay in it.
      chromiumFlags: { 'disable-features': 'AutofillActorMode,GlicActorUi,KillOnInvalidNavigationHeaders,LensOverlay,MacAppCodeSignClone' },
      entitlements: {
        'com.apple.security.cs.allow-jit': true,
        'com.apple.security.cs.allow-unsigned-executable-memory': true,
        'com.apple.security.cs.disable-library-validation': true,
        'com.apple.security.device.microphone': 'Miolo listens only while you dictate to a bot.',
        // The hardened runtime of a signed build lets the microphone in only with this one; the line above is the prompt's text.
        'com.apple.security.device.audio-input': true,
      },
    },
    win: { icon: 'assets/icon.ico' },
  },
  scripts: { postBuild: 'scripts/cef-helpers.ts' },
  runtime: { exitOnLastWindowClosed: true },
  release: { baseUrl: WINDOW_RELEASE_SERVICE ? WINDOW_UPDATES : '' },
} satisfies ElectrobunConfig;
