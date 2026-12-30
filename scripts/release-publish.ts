import { UPDATE_RELEASES_REPOSITORY } from '@miolo/contracts';
// Makes the draft release public once it carries both systems' files:
// the Mac files from bun run release, and the Windows ones, which it downloads from the latest successful
// windows-release run for this version and adds to the draft with this computer's gh sign-in.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { z } from 'zod';

// What people download, what this kind of app reads to update itself (latest…), and what the kind before it reads
// (stable-…). One missing would leave some installed copies without updates.
const NEEDED = [
  'Miolo.dmg',
  'Miolo-mac-arm64.zip',
  'latest-mac.yml',
  'stable-macos-arm64-update.json',
  'stable-macos-arm64-checksum.json',
  'stable-macos-arm64-Miolo.app.tar.zst',
  'Miolo-Setup.exe',
  'latest.yml',
  'stable-win-x64-update.json',
  'stable-win-x64-checksum.json',
  'stable-win-x64-Miolo.tar.zst',
];

const WINDOWS_FILES = /^(?:Miolo-Setup\.exe|latest\.yml|stable-win-x64-.+)$/u;

const releasePublishRelease = z.object({ isDraft: z.boolean(), assets: z.array(z.object({ name: z.string() })) });

const releasePublishRuns = z.array(z.object({
  databaseId: z.number(),
  displayTitle: z.string(),
  conclusion: z.string(),
}));

function releasePublishFail(text: string): never {
  throw new Error(text);
}

function releasePublishRun(args: string[]): string {
  const ran = spawnSync('gh', args, { encoding: 'utf8' });

  if (ran.status !== 0) {
    releasePublishFail(`gh ${args.join(' ')} failed:\n${ran.stderr}`);
  }

  return ran.stdout;
}

function releasePublishView(tag: string) {
  return releasePublishRelease.parse(JSON.parse(releasePublishRun(['release', 'view', tag, '--repo', UPDATE_RELEASES_REPOSITORY, '--json', 'isDraft,assets'])));
}

function releasePublishWindows(version: string, tag: string): void {
  const runs = releasePublishRuns.parse(JSON.parse(releasePublishRun(['run', 'list', '--workflow', 'windows-release.yml', '--limit', '20', '--json', 'databaseId,displayTitle,conclusion'])));

  const run = runs.find(({ displayTitle, conclusion }) => displayTitle === `windows-release ${version}` && conclusion === 'success')
    ?? releasePublishFail(`No successful windows-release run for ${version}: run it from GitHub → Actions → windows-release first.`);

  const dir = mkdtempSync(join(tmpdir(), 'miolo-windows-'));

  try {
    releasePublishRun(['run', 'download', String(run.databaseId), '--name', `miolo-windows-${version}`, '--dir', dir]);

    const files = readdirSync(dir).filter((name) => WINDOWS_FILES.test(name));

    releasePublishRun(['release', 'upload', tag, ...files.map((name) => join(dir, name)), '--repo', UPDATE_RELEASES_REPOSITORY, '--clobber']);
    console.log(`Added ${files.join(', ')} from run ${run.databaseId}.`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const [version = ''] = process.argv.slice(2);

if (!/^\d+\.\d+\.\d+$/u.test(version)) {
  releasePublishFail('Usage: bun run release:publish <version>, for example bun run release:publish 0.1.7');
}

const tag = `v${version}`;

if (!releasePublishView(tag).isDraft) {
  releasePublishFail(`${tag} is already public.`);
}

if (!releasePublishView(tag).assets.some(({ name }) => WINDOWS_FILES.test(name))) {
  releasePublishWindows(version, tag);
}

const release = releasePublishView(tag);
const names = new Set(release.assets.map(({ name }) => name));
const missing = NEEDED.filter((name) => !names.has(name));

if (missing.length > 0) {
  releasePublishFail(`${tag} is missing ${missing.join(', ')}; publishing it now would leave installed copies without updates.`);
}

releasePublishRun(['release', 'edit', tag, '--repo', UPDATE_RELEASES_REPOSITORY, '--draft=false', '--latest']);

console.log(`✓ ${tag} is public with ${release.assets.length} files.`);
