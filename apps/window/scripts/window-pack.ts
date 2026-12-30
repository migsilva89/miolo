// Packs a release of the window: the bundled window (window-build.ts), the staged service (scripts/release-stage.ts at
// the root) and the Bun program that runs it, in one app. It runs on the system the release is for.
import { UPDATE_RELEASES_REPOSITORY } from '@miolo/contracts';
import { build, Platform } from 'electron-builder';
import { spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { z } from 'zod';
import { WINDOW_APP_ID } from '../src/window.constants';
import { windowBuild, windowRun, windowVersion } from './window-build';
import { windowOldHelper, windowOldVersionFile } from './window-old';
import type { AfterPackContext, Configuration } from 'electron-builder';

const WINDOW = resolve(import.meta.dir, '..');

const WINDOW_PACKED = join(WINDOW, 'build', 'release');

export const WINDOW_ARTIFACTS = join(WINDOW, 'artifacts');

export const WINDOW_SETUP = 'Miolo-Setup.exe';

const WINDOW_FEED = `https://github.com/${UPDATE_RELEASES_REPOSITORY}/releases/latest/download`;

const windowElectron = z.object({ version: z.string() });

interface WindowPackOptions {
  service: string;
  signer: string | null;
}

// Icon Composer's .icon needs actool, which only full Xcode ships; an .icns needs only the Command Line Tools' iconutil.
// Both are drawn from the same artwork.
function windowMacIcon(): string {
  if (spawnSync('xcrun', ['--find', 'actool']).status === 0) {
    return join(WINDOW, 'assets', 'Miolo.icon');
  }

  const icon = join(WINDOW, 'build', 'Miolo.icns');

  mkdirSync(join(WINDOW, 'build'), { recursive: true });
  windowRun('iconutil', ['--convert', 'icns', join(WINDOW, 'assets', 'Miolo.iconset'), '--output', icon]);

  return icon;
}

// Before the app is signed. Other agents and the start-at-login entry keep the paths of Bun and the service, so on macOS
// they stay where the versions before Electron had them.
async function windowPackInside({ appOutDir }: AfterPackContext, service: string): Promise<void> {
  const isMac = process.platform === 'darwin';
  const contents = join(appOutDir, 'Miolo.app', 'Contents');
  const resources = isMac ? join(contents, 'Resources') : join(appOutDir, 'resources');
  const bun = isMac ? join(contents, 'MacOS', 'bun') : join(appOutDir, 'bun.exe');

  cpSync(service, join(resources, 'app', 'service'), { recursive: true });
  copyFileSync(process.execPath, bun);
  chmodSync(bun, 0o755);

  if (isMac) {
    // Written by hand: electron-builder adds it only when it makes the download itself.
    writeFileSync(join(resources, 'app-update.yml'), `provider: generic\nurl: ${WINDOW_FEED}\nupdaterCacheDirName: miolo-updater\n`);
    windowRun('clang', ['-O2', '-arch', 'arm64', '-mmacosx-version-min=13.0', '-o', join(contents, 'MacOS', 'launcher'), join(WINDOW, 'native', 'miolo-launcher.c')]);
    writeFileSync(join(resources, 'version.json'), windowOldVersionFile(await windowVersion()));
    await windowOldHelper(join(resources, 'uninstall'));
  }
}

function windowPackConfig({ service, signer }: WindowPackOptions, app: string, electronVersion: string): Configuration {
  const entitlements = join(WINDOW, 'assets', 'entitlements.plist');

  return {
    appId: WINDOW_APP_ID,
    productName: 'Miolo',
    electronVersion,
    npmRebuild: false,
    directories: { app, output: WINDOW_PACKED, buildResources: join(WINDOW, 'assets') },
    files: ['**/*'],
    asar: true,
    // The app's signature opens its saved passwords, so nobody may use Miolo's own program to run other code.
    electronFuses: {
      runAsNode: false,
      enableNodeOptionsEnvironmentVariable: false,
      enableNodeCliInspectArguments: false,
      enableEmbeddedAsarIntegrityValidation: true,
      onlyLoadAppFromAsar: true,
      enableCookieEncryption: true,
      grantFileProtocolExtraPrivileges: false,
    },
    afterPack: async (context) => windowPackInside(context, service),
    publish: { provider: 'generic', url: WINDOW_FEED },
    mac: {
      target: 'dir',
      icon: process.platform === 'darwin' ? windowMacIcon() : null,
      category: 'public.app-category.productivity',
      identity: signer,
      hardenedRuntime: true,
      gatekeeperAssess: false,
      notarize: false,
      // Only programs carry a signature of their own; the app's covers the rest. Signing each language file and each file
      // of the service took five minutes.
      signIgnore: [String.raw`/Contents/Resources/app/service/(?!.*\.(?:node|dylib)$)`, String.raw`\.(?:pak|dat|bin|car|icns|asar)$`],
      entitlements,
      entitlementsInherit: entitlements,
      extendInfo: {
        NSMicrophoneUsageDescription: 'Miolo listens only while you dictate to a bot, or when you allow a site to.',
        NSCameraUsageDescription: 'A site in a space\'s browser asks for the camera; Miolo asks you first, site by site.',
        NSLocationUsageDescription: 'A site in a space\'s browser asks where you are; Miolo asks you first, site by site.',
        NSAudioCaptureUsageDescription: 'A site in a space\'s browser asks to record sound.',
      },
    },
    win: { target: 'nsis', icon: join(WINDOW, 'assets', 'icon.ico'), artifactName: WINDOW_SETUP },
    nsis: {
      oneClick: true,
      perMachine: false,
      shortcutName: 'Miolo',
      uninstallDisplayName: 'Miolo',
      deleteAppDataOnUninstall: false,
      differentialPackage: false,
    },
  };
}

// Returns the folder electron-builder left its result in.
export async function windowPack(options: WindowPackOptions): Promise<string> {
  const app = await windowBuild();
  const { version } = windowElectron.parse(await Bun.file(join(WINDOW, 'node_modules', 'electron', 'package.json')).json());
  const platform = process.platform === 'darwin' ? Platform.MAC : Platform.WINDOWS;

  rmSync(WINDOW_PACKED, { recursive: true, force: true });
  mkdirSync(WINDOW_ARTIFACTS, { recursive: true });
  await build({
    targets: platform.createTarget(),
    config: windowPackConfig(options, app, version),
    publish: 'never',
  });

  return WINDOW_PACKED;
}
