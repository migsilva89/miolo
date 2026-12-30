import { windowOldFeed, windowOldTree } from '@miolo/window/scripts/window-old';
import { WINDOW_ARTIFACTS, WINDOW_SETUP, windowPack } from '@miolo/window/scripts/window-pack';
// Builds the Windows Miolo from the staged service (release-stage.ts), unsigned for now.
// Run it on Windows: the native packages it copies are this system's.
import { copyFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { releaseFail, releaseManifest, releaseStage, releaseStep, STAGE, WINDOW } from './release-stage';

if (process.platform !== 'win32') {
  releaseFail('Build the Windows release on Windows; bun run release:build makes the macOS one.');
}

const size = await releaseStage();

releaseStep('Building the app and its installer');

const packed = await windowPack({ service: STAGE, signer: null });
const { version } = releaseManifest(WINDOW);

for (const name of [WINDOW_SETUP, 'latest.yml']) {
  copyFileSync(join(packed, name), join(WINDOW_ARTIFACTS, name));
}

releaseStep('Making the update files for the kind of app before this one');

const parent = await windowOldTree(join(packed, WINDOW_SETUP), version);

await windowOldFeed(parent, version, WINDOW_ARTIFACTS);
rmSync(parent, { recursive: true, force: true });

console.log(`\n✓ Built, unsigned (the service inside is ${Math.round(size / 1_000_000)} MB):`);

for (const name of readdirSync(WINDOW_ARTIFACTS)) {
  console.log(`  ${name} (${Math.round(statSync(join(WINDOW_ARTIFACTS, name)).size / 1_000_000)} MB)`);
}
