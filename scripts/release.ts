import { UPDATE_NOTES_END, UPDATE_NOTES_START, UPDATE_RELEASES_REPOSITORY } from '@miolo/contracts';
// Cuts a release: checks, builds, signs and notarises (release-build.ts), tags the private repository, and publishes the
// DMG and the update files on the public releases repository, whose latest release is the update feed. See RELEASING.md.
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';

const ROOT = join(import.meta.dir, '..');

const ARTIFACTS = join(ROOT, 'apps', 'window', 'artifacts');

const GATE = ['check', 'lint', 'lint:dead', 'lint:cycles', 'service:check'];

const UPDATE_FILES = /^(?:stable-macos-arm64-.+|Miolo-mac-arm64\.zip|latest-mac\.yml)$/u;

const [requested = '', ...flags] = process.argv.slice(2);
const isPreflightSkipped = flags.includes('--skip-preflight');

function releaseFail(text: string): never {
  throw new Error(text);
}

function releaseRun(command: string, args: string[], isQuiet = true): string {
  const ran = spawnSync(command, args, {
    cwd: ROOT,
    encoding: 'utf8',
    stdio: isQuiet ? 'pipe' : 'inherit',
  });

  if (ran.status !== 0) {
    releaseFail(`${command} ${args.join(' ')} failed${isQuiet ? `:\n${ran.stdout}${ran.stderr}` : ''}`);
  }

  return isQuiet ? ran.stdout.trim() : '';
}

function releaseStep(text: string): void {
  console.log(`\n▸ ${text}`);
}

// The version's entries in CHANGELOG.md: the lines under "## <version>" up to the next heading. They become the
// release's text, which installed copies show under "What's new", so a release without them does not start.
function releaseChangelog(release: string): string {
  const lines = readFileSync(join(ROOT, 'CHANGELOG.md'), 'utf8').split('\n');
  const start = lines.indexOf(`## ${release}`);
  const rest = start === -1 ? [] : lines.slice(start + 1);
  const end = rest.findIndex((line) => line.startsWith('## '));
  const section = (end === -1 ? rest : rest.slice(0, end)).join('\n').trim();

  if (!section.split('\n').some((line) => line.startsWith('- '))) {
    releaseFail(`CHANGELOG.md has no entries for ${release}; move them from Unreleased under ## ${release}.`);
  }

  return section;
}

const { version } = z.object({ version: z.string() }).parse(JSON.parse(readFileSync(join(ROOT, 'apps', 'window', 'package.json'), 'utf8')));
const tag = `v${version}`;

if (!/^\d+\.\d+\.\d+$/u.test(requested)) {
  releaseFail('Usage: bun run release <version> [--skip-preflight], for example bun run release 0.1.2');
}

if (requested !== version) {
  releaseFail(`apps/window/package.json says ${version}; set it to ${requested} in a commit on main first.`);
}

const changelog = releaseChangelog(version);

if (isPreflightSkipped) {
  console.log('Preflight skipped: no check of the branch, and no tag in this repository.');
} else {
  releaseStep('Checking the branch');

  if (releaseRun('git', ['status', '--porcelain']) !== '') {
    releaseFail('The tree has uncommitted changes.');
  }

  if (releaseRun('git', ['branch', '--show-current']) !== 'main') {
    releaseFail('Releases are cut from main.');
  }

  releaseRun('git', ['fetch', 'origin', 'main', '--tags']);

  if (releaseRun('git', ['rev-parse', 'HEAD']) !== releaseRun('git', ['rev-parse', 'origin/main'])) {
    releaseFail('main is not in sync with origin/main.');
  }

  if (releaseRun('git', ['tag', '--list', tag]) !== '') {
    releaseFail(`${tag} already exists.`);
  }
}

if (spawnSync('gh', ['release', 'view', tag, '--repo', UPDATE_RELEASES_REPOSITORY], { stdio: 'ignore' }).status === 0) {
  releaseFail(`${UPDATE_RELEASES_REPOSITORY} already has ${tag}.`);
}

for (const script of GATE) {
  releaseStep(`bun run ${script}`);
  releaseRun(process.execPath, ['run', script], false);
}

releaseStep('Building, signing and notarising');
releaseRun(process.execPath, ['run', 'release:build'], false);

const files = readdirSync(ARTIFACTS).filter((name) => name === 'Miolo.dmg' || UPDATE_FILES.test(name));

if (!['Miolo.dmg', 'latest-mac.yml', 'stable-macos-arm64-update.json'].every((name) => files.includes(name))) {
  releaseFail(`The build left no DMG or no update feed in ${ARTIFACTS}`);
}

if (!isPreflightSkipped) {
  releaseStep(`Tagging ${tag}`);
  releaseRun('git', ['tag', tag]);
  releaseRun('git', ['push', 'origin', tag]);
}

releaseStep(`Making ${tag} on ${UPDATE_RELEASES_REPOSITORY} as a draft`);

const notes = [
  UPDATE_NOTES_START,
  changelog,
  UPDATE_NOTES_END,
  '',
  `Miolo ${version} for Macs with Apple silicon (macOS 13 or newer) and for Windows 10 or newer (x64).`,
  '',
  '- **Mac:** download **Miolo.dmg**, open it and drag Miolo to Applications.',
  '- **Windows:** download **Miolo-Setup.exe** and open it. It is not signed yet: if Windows warns, choose "More info" → "Run anyway". It installs for your user only, with no admin password.',
  '',
  'A copy already installed updates itself and offers a restart on its home bar. The other files are the update feeds; installed copies read them.',
].join('\n');

// A draft until the Windows files join it (release:publish): installed copies read the latest release, so a release
// with one system's files only would leave the other without updates.
releaseRun('gh', ['release', 'create', tag, ...files.map((name) => join(ARTIFACTS, name)), '--repo', UPDATE_RELEASES_REPOSITORY, '--title', `Miolo ${version}`, '--notes', notes, '--draft']);

console.log(`\n✓ Draft ${tag} made with the Mac files. Next: run the windows-release workflow for ${version}, then bun run release:publish ${version}.`);
