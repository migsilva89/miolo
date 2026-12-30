# Releasing Miolo

A release is the signed, notarised `Miolo.app` for Macs with Apple silicon and the unsigned Windows (x64) installer
that people download, in one GitHub release that installed copies update to.

## Once per Mac

- A **Developer ID Application** certificate in the keychain: `security find-identity -v -p codesigning`.
- A **notarytool profile** of the same team, stored once:
  `xcrun notarytool store-credentials <name> --apple-id <email> --team-id <TEAMID> --password <app-specific password>`.
  Any profile of the team works for every app of that team. Check it with
  `xcrun notarytool history --keychain-profile <name>`. The password never goes in a file or this repository.
- `gh` signed in to the account that owns the releases repository (`gh auth status`).

## Cutting a version

1. On `main`, set the new version in `apps/window/package.json` and move `CHANGELOG.md`'s Unreleased entries under
   `## <version>`; commit and push both. The release refuses a version with no entries: they become the release's text,
   which installed copies show under "What's new" on the update pill.
2. Run, with your notarytool profile's name:

   ```sh
   MIOLO_NOTARY_PROFILE=<name> bun run release <version>
   ```

   It stops at the first failure. In order, it:
   - checks that the version matches `apps/window/package.json`, the tree is clean, you are on `main` and in sync
     with `origin/main`, and the tag does not exist yet;
   - runs the gate (`check`, `lint`, `lint:dead`, `lint:cycles`, `service:check`);
   - builds the app with `bun run release:build`: bundles the service, packs it with the window and
     Bun (`apps/window/scripts/window-pack.ts`), signs everything, notarises and staples the app and then the DMG,
     makes the update files, and checks the DMG as another Mac would;
   - tags `v<version>` here and pushes the tag;
   - makes `v<version>` on the public releases repository **as a draft**, with the Mac files below.
3. Build Windows: `gh workflow run windows-release.yml -f version=<version>` (or GitHub → Actions → windows-release →
   Run workflow). It builds the tag on GitHub's Windows machine (about 10 minutes, billed double) and keeps the files
   as the run's artifact, which can be downloaded and tried before publishing. Without GitHub, on a Windows PC:
   `bun install --frozen-lockfile`, `bun run release:build:windows`, then
   `gh release upload v<version> apps/window/artifacts/* --repo migsilva89/miolo`.
4. `bun run release:publish <version>` adds the Windows files from that run to the draft (when the draft has none),
   checks it holds both systems' files and makes it the latest release. Until then nothing reaches installed copies,
   so a release never leaves one system without updates.

   Apple usually answers each of the two notarisations within a few minutes.

`--skip-preflight` skips the branch checks and the tag, for a test cut from an uncommitted branch. The gate still runs.
Do not use it for a version friends will keep.

## What a release holds

| File | For |
|---|---|
| `Miolo.dmg` | People. Link it as `https://github.com/migsilva89/miolo/releases/latest/download/Miolo.dmg`. |
| `latest-mac.yml`, `Miolo-mac-arm64.zip` | The Mac update feed and update. |
| `Miolo-Setup.exe` | People on Windows, and the Windows update. Unsigned, so SmartScreen warns; it installs per user in `%LOCALAPPDATA%\Programs` with no admin. |
| `latest.yml` | The Windows update feed. |
| `stable-macos-arm64-*`, `stable-win-x64-*` | The same app as an update for Miolo 0.1.71 and earlier, whose window ran on Electrobun (`apps/window/scripts/window-old.ts`). |

Keep the `stable-*` files in every release: a copy that has been closed for months still looks for them, and it is the
only way it finds the new kind of app.

No updater ever fetches the DMG, so the DMG's download count is people only and update files are counted apart. Never
point a website or a README at anything but `Miolo.dmg`. Never delete the update files of the latest release: every
installed copy would stop finding updates.

## How updates reach people

An installed copy checks the latest release at start and every 6 hours, downloads the update in the background and
shows "Miolo has an update · What's new · Restart" on the home bar; What's new lists the headlines of every release
since the installed one, read from the releases' text. Restart stops the service, replaces the app and opens it again,
which starts the new service. Nothing restarts without the person pressing it.

## Checking a release by hand

```sh
spctl -a -vv -t exec /Volumes/Miolo/Miolo.app    # accepted, source=Notarized Developer ID
xcrun stapler validate Miolo.dmg
syspolicy_check distribution /Applications/Miolo.app
```

## Testing an update

Test on another macOS account or another computer. An updated app opens again with the user's own environment, so a
copy started with a `MIOLO_DATA_DIR` comes back using the real data folder of whoever is logged in.

## When it fails

- **Notarisation answers `Invalid`:** the script prints the submission id; read why with
  `xcrun notarytool log <id> --keychain-profile <name>`.
- **"No Developer ID Application certificate":** the certificate expired or is missing from the login keychain.
- **"already has v<version>":** that version is published; raise the version.
