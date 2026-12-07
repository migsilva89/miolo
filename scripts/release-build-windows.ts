// Builds the Windows Miolo from the staged service (release-stage.ts), unsigned for now.
// Run it on Windows: the native packages it copies are this system's.
import { spawnSync } from 'node:child_process';
import { readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { releaseFail, releaseStage, releaseStep, ROOT, STAGE_NAME, WINDOW } from './release-stage';

if (process.platform !== 'win32') {
  releaseFail('Build the Windows release on Windows; bun run release:build makes the macOS one.');
}

const size = await releaseStage();

releaseStep('Building the app');

const built = spawnSync(process.execPath, ['run', 'build', '--env=stable'], {
  cwd: WINDOW,
  env: { ...process.env, MIOLO_RELEASE_SERVICE: STAGE_NAME },
  stdio: 'inherit',
});

if (built.status !== 0) {
  releaseFail('electrobun build failed');
}

const artifacts = join(WINDOW, 'artifacts');
const files = readdirSync(artifacts);

// Electrobun 2.0.2 leaves win-x64-Miolo-Setup.zip (Miolo-Setup.exe with the .installer folder it unpacks beside it),
// which is what people download, and the update feed with its full archive.
if (!files.some((name) => name.endsWith('-Setup.zip')) || !files.some((name) => name.endsWith('-update.json'))) {
  releaseFail(`The build left no installer or no update feed in ${relative(ROOT, artifacts)}: ${files.join(', ')}`);
}

console.log(`\n✓ Built, unsigned (the service inside is ${Math.round(size / 1_000_000)} MB):`);

for (const name of files) {
  console.log(`  ${name} (${Math.round(statSync(join(artifacts, name)).size / 1_000_000)} MB)`);
}
