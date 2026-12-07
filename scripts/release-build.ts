// Builds the macOS Miolo.app from the staged service (release-stage.ts). It is signed with the Developer ID found in the
// keychain, notarised with the notarytool profile named in MIOLO_NOTARY_PROFILE, stapled, and checked as a stranger's
// Mac would.
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readdirSync, rmSync, statSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, relative } from 'node:path';
import { z } from 'zod';
import { releaseFail, releaseRun, releaseStage, releaseStep, ROOT, STAGE_NAME, WINDOW } from './release-stage';

const releaseNotarised = z.object({ id: z.string(), status: z.string() });

const NOTARY_PROFILE = 'MIOLO_NOTARY_PROFILE';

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

// The app people open is Electrobun's self-extracting wrapper; on first open it unpacks the real app from a .tar.zst
// in place. Apple does not look inside that archive, so the real app is notarised on its own (it cannot be stapled
// inside the archive; a copy unpacked on a Mac is not quarantined, and Gatekeeper finds its ticket online).
function releaseNotariseInner(archive: string, profile: string): void {
  const dir = mkdtempSync(join(tmpdir(), 'miolo-inner-'));

  try {
    releaseRun('tar', ['-xf', archive, '-C', dir]);
    releaseRun('ditto', ['-c', '-k', '--keepParent', join(dir, 'Miolo.app'), join(dir, 'Miolo.zip')]);
    releaseSubmit(join(dir, 'Miolo.zip'), profile);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// Apple's answer is stapled to the file itself, so it opens on a Mac with no network too.
function releaseNotarise(upload: string, stapled: string, profile: string): void {
  releaseSubmit(upload, profile);
  releaseRun('xcrun', ['stapler', 'staple', stapled]);
  releaseRun('xcrun', ['stapler', 'validate', stapled]);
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

releaseStep('Building the app');

const built = spawnSync(process.execPath, ['run', 'build', '--env=stable'], {
  cwd: WINDOW,
  env: {
    ...process.env,
    MIOLO_RELEASE_SERVICE: STAGE_NAME,
    ELECTROBUN_DEVELOPER_ID: identity.name,
    ELECTROBUN_TEAMID: identity.team,
  },
  stdio: 'inherit',
});

if (built.status !== 0) {
  releaseFail('electrobun build failed');
}

const app = join(WINDOW, 'build', 'stable-macos-arm64', 'Miolo.app');
const dmg = join(WINDOW, 'artifacts', 'Miolo.dmg');
const upload = join(mkdtempSync(join(tmpdir(), 'miolo-notary-')), 'Miolo.zip');

releaseStep('Notarising the app the wrapper unpacks (Apple usually answers within minutes)');
releaseNotariseInner(join(WINDOW, 'artifacts', 'stable-macos-arm64-Miolo.app.tar.zst'), notaryProfile);

releaseStep('Notarising and stapling the app');
releaseRun('ditto', ['-c', '-k', '--keepParent', app, upload]);
releaseNotarise(upload, app, notaryProfile);
rmSync(dirname(upload), { recursive: true, force: true });

releaseStep('Making, notarising and stapling the DMG');
releaseImage(app, dmg, identity.name);
releaseNotarise(dmg, dmg, notaryProfile);

releaseStep('Checking the app inside the DMG as another Mac would');
releaseVerify(dmg);

console.log(`\n✓ Signed, notarised and stapled: ${relative(ROOT, dmg)} (${Math.round(statSync(dmg).size / 1_000_000)} MB; the service inside is ${Math.round(size / 1_000_000)} MB).`);
