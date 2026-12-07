// Builds native/window-cdp.mm, the in-process DevTools bridge, into the app next to its main executable. The library
// calls CEF's C++ classes through their virtual tables, so it must be compiled against the headers of the exact CEF
// version inside the app: the build stops when Electrobun ships another one, until CDP_BRIDGE_CEF is moved with it.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const CDP_BRIDGE_CEF = '156.0.7+g47dbc1d+chromium-156.0.8078.17';

const CDP_BRIDGE_LIBRARY = 'libmiolo_cdp.dylib';

const CDP_BRIDGE_CACHE = join(import.meta.dir, '..', '.cache', `cef-${CDP_BRIDGE_CEF.split('+')[0]}`);

function cdpBridgeRun(command: string, args: string[]) {
  const ran = spawnSync(command, args, { stdio: 'inherit' });

  if (ran.status !== 0) {
    throw new Error(`cdp-bridge: ${command} ${args.join(' ')} failed`);
  }
}

function cdpBridgeHeaders(): string {
  if (existsSync(join(CDP_BRIDGE_CACHE, 'include', 'cef_browser.h'))) {
    return CDP_BRIDGE_CACHE;
  }

  mkdirSync(CDP_BRIDGE_CACHE, { recursive: true });

  const url = `https://cef-builds.spotifycdn.com/cef_binary_${encodeURIComponent(CDP_BRIDGE_CEF)}_macosarm64_minimal.tar.bz2`;

  cdpBridgeRun('/bin/sh', ['-c', `curl -fsSL "${url}" | tar -xjf - -C "${CDP_BRIDGE_CACHE}" --strip-components=1 '*/include'`]);

  return CDP_BRIDGE_CACHE;
}

export function cdpBridgeBuild(app: string) {
  const plist = readFileSync(join(app, 'Contents', 'Frameworks', 'Chromium Embedded Framework.framework', 'Resources', 'Info.plist'), 'utf8');
  const shipped = /<key>CFBundleShortVersionString<\/key>\s*<string>([^<]+)<\/string>/u.exec(plist)?.[1] ?? '';

  if (!shipped.startsWith(`${CDP_BRIDGE_CEF.split('+')[0]}.`)) {
    throw new Error(`cdp-bridge: the app carries CEF ${shipped}, but the bridge is built for ${CDP_BRIDGE_CEF}; move CDP_BRIDGE_CEF to the new version`);
  }

  cdpBridgeRun('xcrun', [
    'clang++',
    '-std=c++20',
    '-ObjC++',
    '-fobjc-arc',
    '-arch',
    'arm64',
    '-mmacosx-version-min=11.0',
    '-DNDEBUG',
    '-O2',
    '-I',
    cdpBridgeHeaders(),
    '-dynamiclib',
    '-undefined',
    'dynamic_lookup',
    join(import.meta.dir, '..', 'native', 'window-cdp.mm'),
    '-o',
    join(app, 'Contents', 'MacOS', CDP_BRIDGE_LIBRARY),
  ]);

  // A release build (scripts/release-build.ts) names its Developer ID here; the library is signed like the rest of
  // the app, so notarisation accepts it.
  const signer = process.env.ELECTROBUN_DEVELOPER_ID;

  if (signer) {
    cdpBridgeRun('codesign', ['--force', '--sign', signer, '--timestamp', '--options', 'runtime', join(app, 'Contents', 'MacOS', CDP_BRIDGE_LIBRARY)]);
  }
}
