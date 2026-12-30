import { windowOldFeed } from '@miolo/window/scripts/window-old';
import { WINDOW_ARTIFACTS, windowPack } from '@miolo/window/scripts/window-pack';
// Builds the macOS Miolo.app from the staged service (release-stage.ts). It is signed with the Developer ID found in the
// keychain, notarised with the notarytool profile named in MIOLO_NOTARY_PROFILE, stapled, and checked as a stranger's
// Mac would.
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, relative } from 'node:path';
import { z } from 'zod';
import { releaseFail, releaseManifest, releaseRun, releaseStage, releaseStep, ROOT, STAGE, WINDOW } from './release-stage';

const releaseNotarised = z.object({ id: z.string(), status: z.string() });

const NOTARY_PROFILE = 'MIOLO_NOTARY_PROFILE';

const RELEASE_ZIP = 'Miolo-mac-arm64.zip';

// Only names leave the keychain: the certificate's and the notary profile's. Neither secret is read here.
function releaseIdentity(): { name: string; team: string } {
  const listed = spawnSync('security', ['find-identity', '-v', '-p', 'codesigning'], { encoding: 'utf8' }).stdout;
  const found = /"(Developer ID Application: .+ \(([A-Z0-9]{10})\))"/u.exec(listed);

  if (!found?.[1] || !found[2]) {
    return releaseFail('No "Developer ID Application" certificate in the keychain; a release opens on other Macs only with one.');
  }

  return { name: found[1], team: found[2] };
}

function releaseNotaryProfile(): string {
  const profile = process.env[NOTARY_PROFILE];

  if (!profile) {
    return releaseFail(`Set ${NOTARY_PROFILE} to a notarytool keychain profile of the same team (xcrun notarytool store-credentials <name>).`);
  }

  if (spawnSync('xcrun', ['notarytool', 'history', '--keychain-profile', profile], { stdio: 'ignore' }).status !== 0) {
    releaseFail(`The notary profile "${profile}" does not answer; check it with: xcrun notarytool history --keychain-profile ${profile}`);
  }

  return profile;
}

function releaseSubmit(upload: string, profile: string): void {
  const submitted = releaseNotarised.parse(JSON.parse(releaseRun('xcrun', ['notarytool', 'submit', upload, '--keychain-profile', profile, '--wait', '--output-format', 'json'])));

  if (submitted.status !== 'Accepted') {
    releaseFail(`Apple answered ${submitted.status}; read why with: xcrun notarytool log ${submitted.id} --keychain-profile ${profile}`);
  }
}

// Apple's answer is stapled to the file itself, so it opens on a Mac with no network too.
function releaseNotarise(upload: string, stapled: string, profile: string): void {
  releaseSubmit(upload, profile);
  releaseRun('xcrun', ['stapler', 'staple', stapled]);
  releaseRun('xcrun', ['stapler', 'validate', stapled]);
}

// What electron-updater reads: the stapled app in a zip, and a small file with its checksum.
async function releaseFeed(app: string, version: string): Promise<void> {
  const zip = join(WINDOW_ARTIFACTS, RELEASE_ZIP);

  releaseRun('ditto', ['-c', '-k', '--sequesterRsrc', '--keepParent', app, zip]);

  const hash = new Bun.CryptoHasher('sha512').update(await Bun.file(zip).bytes()).digest('base64');

  writeFileSync(join(WINDOW_ARTIFACTS, 'latest-mac.yml'), [
    `version: ${version}`,
    'files:',
    `  - url: ${RELEASE_ZIP}`,
    `    sha512: ${hash}`,
    `    size: ${statSync(zip).size}`,
    `path: ${RELEASE_ZIP}`,
    `sha512: ${hash}`,
    `releaseDate: '${new Date().toISOString()}'`,
    '',
  ].join('\n'));
}

// The image people download: the stapled app and a link to Applications, signed itself.
// hdiutil's diskimages-helper can keep the image it made open for good, and notarytool then waits on that file forever
// (seen twice on 2026-11-24), so the image is made elsewhere and a fresh copy is the one signed and sent to Apple.
function releaseImage(app: string, dmg: string, signer: string): void {
  const root = mkdtempSync(join(tmpdir(), 'miolo-image-'));
  const made = join(mkdtempSync(join(tmpdir(), 'miolo-dmg-made-')), basename(dmg));

  try {
    releaseRun('ditto', [app, join(root, basename(app))]);
    symlinkSync('/Applications', join(root, 'Applications'));
    rmSync(dmg, { force: true });
    releaseRun('hdiutil', ['create', '-volname', 'Miolo', '-srcfolder', root, '-format', 'ULFO', '-ov', made]);
    copyFileSync(made, dmg);
    releaseRun('codesign', ['--sign', signer, '--timestamp', dmg]);
  } finally {
    rmSync(root, { recursive: true, force: true });
    rmSync(dirname(made), { recursive: true, force: true });
  }
}

// What a stranger's Mac checks: the app inside the image is accepted as notarised and its signature holds throughout.
function releaseVerify(dmg: string): void {
  const mount = mkdtempSync(join(tmpdir(), 'miolo-dmg-'));

  releaseRun('hdiutil', ['attach', dmg, '-nobrowse', '-readonly', '-mountpoint', mount]);

  try {
    const app = join(mount, readdirSync(mount).find((name) => name.endsWith('.app')) ?? releaseFail('The image holds no app'));
    const assessed = releaseRun('spctl', ['-a', '-vv', '-t', 'exec', app]);

    if (!assessed.includes('accepted') || !assessed.includes('source=Notarized Developer ID')) {
      releaseFail(`Gatekeeper does not accept the app in the image:\n${assessed}`);
    }

    releaseRun('codesign', ['--verify', '--deep', '--strict', app]);
    releaseRun('xcrun', ['stapler', 'validate', app]);
  } finally {
    releaseRun('hdiutil', ['detach', mount]);
  }
}

const identity = releaseIdentity();
const notaryProfile = releaseNotaryProfile();

console.log(`Signing as ${identity.name}; notarising with the "${notaryProfile}" profile.`);

const size = await releaseStage();

releaseStep('Building and signing the app');

const packed = await windowPack({ service: STAGE, signer: identity.name.replace('Developer ID Application: ', '') });
const { version } = releaseManifest(WINDOW);
const app = join(packed, 'mac-arm64', 'Miolo.app');
const dmg = join(WINDOW_ARTIFACTS, 'Miolo.dmg');
const upload = join(mkdtempSync(join(tmpdir(), 'miolo-notary-')), 'Miolo.zip');

releaseStep('Notarising and stapling the app (Apple usually answers within minutes)');
releaseRun('ditto', ['-c', '-k', '--keepParent', app, upload]);
releaseNotarise(upload, app, notaryProfile);
rmSync(dirname(upload), { recursive: true, force: true });

releaseStep('Making the update files, for this kind of app and for the one before it');
await releaseFeed(app, version);
await windowOldFeed(dirname(app), version, WINDOW_ARTIFACTS);

releaseStep('Making, notarising and stapling the DMG');
releaseImage(app, dmg, identity.name);
releaseNotarise(dmg, dmg, notaryProfile);

releaseStep('Checking the app inside the DMG as another Mac would');
releaseVerify(dmg);

console.log(`\n✓ Signed, notarised and stapled: ${relative(ROOT, dmg)} (${Math.round(statSync(dmg).size / 1_000_000)} MB; the service inside is ${Math.round(size / 1_000_000)} MB).`);
