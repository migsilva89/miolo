// The way across for Miolo 0.1.71 and earlier, whose window ran on Electrobun: the new app packed as an update their
// updater accepts. Every release carries these files, so a copy that skipped versions can still cross.
import { UPDATE_RELEASES_REPOSITORY } from '@miolo/contracts';
import { copyFileSync, cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { WINDOW_APP_ID } from '../src/window.constants';
import { windowRun } from './window-build';

const WINDOW = resolve(import.meta.dir, '..');

const WINDOW_OLD_IS_MAC = process.platform === 'darwin';

const WINDOW_OLD_SYSTEM = WINDOW_OLD_IS_MAC ? 'macos-arm64' : 'win-x64';

const WINDOW_OLD_APP = WINDOW_OLD_IS_MAC ? 'Miolo.app' : 'Miolo';

const WINDOW_OLD_ARCHIVE = `stable-${WINDOW_OLD_SYSTEM}-${WINDOW_OLD_APP}.tar.zst`;

const WINDOW_OLD_LAST = '0.1.71';

const WINDOW_OLD_SHA256 = WINDOW_OLD_IS_MAC ? '3008bfe35bafbee1b97a16f1d4b9227cdb6d7769427161fea115866e9fe0bb23' : 'ed7bdc038d11f568ed07b8534e5c44b145ff5fb94468a5fcf8bf1357dc76104e';

const WINDOW_OLD_LEVEL = 15;

// The old updater takes a name of 1 to 13 digits and small letters, and turns down the whole update for any other.
function windowOldHash(version: string): string {
  const hash = `e${version.replaceAll('.', 'x')}`;

  if (!/^[a-z0-9]{1,13}$/u.test(hash)) {
    throw new Error(`The old updater would refuse ${hash} as the name of ${version}`);
  }

  return hash;
}

// The updater opens only an app whose file says it is the one the feed promised.
export function windowOldVersionFile(version: string): string {
  return JSON.stringify({
    version,
    hash: windowOldHash(version),
    channel: 'stable',
    baseUrl: `https://github.com/${UPDATE_RELEASES_REPOSITORY}/releases/latest/download`,
    updateAuthority: 'direct',
    name: 'Miolo',
    displayName: 'Miolo',
    identifier: WINDOW_APP_ID,
  });
}

// Electrobun's own helper, which its updater looks for in the new app and runs. It comes from the last release that had
// Electrobun, checked against the file that was published.
export async function windowOldHelper(to: string): Promise<void> {
  const answer = await fetch(`https://github.com/${UPDATE_RELEASES_REPOSITORY}/releases/download/v${WINDOW_OLD_LAST}/${WINDOW_OLD_ARCHIVE}`);
  const packed = await answer.bytes();

  if (!answer.ok || new Bun.CryptoHasher('sha256').update(packed).digest('hex') !== WINDOW_OLD_SHA256) {
    throw new Error(`${WINDOW_OLD_ARCHIVE} of ${WINDOW_OLD_LAST} is not the file that was published (${answer.status})`);
  }

  const dir = mkdtempSync(join(tmpdir(), 'miolo-old-'));
  const inside = WINDOW_OLD_IS_MAC ? ['Miolo.app', 'Contents', 'Resources', 'uninstall'] : ['Miolo', 'Resources', 'uninstall'];

  try {
    await Bun.write(join(dir, 'old.tar'), await Bun.zstdDecompress(packed));
    windowRun('tar', ['-xf', join(dir, 'old.tar'), '-C', dir, inside.join('/')]);
    copyFileSync(join(dir, ...inside), to);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// On Windows the update is a small program and the new installer: the new app lives in another folder.
export async function windowOldTree(setup: string, version: string): Promise<string> {
  const parent = mkdtempSync(join(tmpdir(), 'miolo-starter-'));
  const tree = join(parent, WINDOW_OLD_APP);
  const compiler = join(process.env.WINDIR ?? String.raw`C:\Windows`, 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe');

  mkdirSync(join(tree, 'bin'), { recursive: true });
  mkdirSync(join(tree, 'Resources'), { recursive: true });
  windowRun(compiler, [
    '/nologo',
    '/target:winexe',
    '/r:System.Windows.Forms.dll,System.Drawing.dll',
    `/win32icon:${join(WINDOW, 'assets', 'icon.ico')}`,
    `/out:${join(tree, 'bin', 'launcher.exe')}`,
    join(WINDOW, 'native', 'miolo-starter.cs'),
  ]);
  cpSync(setup, join(tree, 'Resources', 'Miolo-Setup.exe'));
  writeFileSync(join(tree, 'Resources', 'version.json'), windowOldVersionFile(version));
  await windowOldHelper(join(tree, 'Resources', 'uninstall'));

  return parent;
}

// The archive and the two small files the old updater reads, in the release's folder.
export async function windowOldFeed(parent: string, version: string, artifacts: string): Promise<void> {
  const dir = mkdtempSync(join(tmpdir(), 'miolo-feed-'));
  const tar = join(dir, 'new.tar');
  const isolated = WINDOW_OLD_IS_MAC ? ['--no-xattrs', '--no-mac-metadata'] : [];

  try {
    windowRun('tar', [...isolated, '--format', 'pax', '-cf', tar, '-C', parent, WINDOW_OLD_APP]);

    const bytes = await Bun.file(tar).bytes();
    const hash = windowOldHash(version);

    await Bun.write(join(artifacts, WINDOW_OLD_ARCHIVE), await Bun.zstdCompress(bytes, { level: WINDOW_OLD_LEVEL }));
    await Bun.write(join(artifacts, `stable-${WINDOW_OLD_SYSTEM}-checksum.json`), JSON.stringify({
      hash,
      tarSha256: new Bun.CryptoHasher('sha256').update(bytes).digest('hex'),
      tarSize: bytes.length,
    }));
    await Bun.write(join(artifacts, `stable-${WINDOW_OLD_SYSTEM}-update.json`), JSON.stringify({
      schemaVersion: 1,
      identifier: WINDOW_APP_ID,
      channel: 'stable',
      version,
      hash,
      platform: WINDOW_OLD_IS_MAC ? 'macos' : 'win',
      arch: WINDOW_OLD_IS_MAC ? 'arm64' : 'x64',
      artifact: { file: WINDOW_OLD_ARCHIVE },
    }));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
