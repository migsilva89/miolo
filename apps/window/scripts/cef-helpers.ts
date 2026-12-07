// Electrobun 2.0.2 ships the Chromium helper apps without an Info.plist, so macOS shows each running
// helper ("bun Helper") as a blank app in the Dock, and asks for notification rights in the name of
// "bun Helper (Alerts)". This post-build step gives each helper what Chromium's own helpers carry:
// LSUIElement to stay out of the Dock, and the app's name and icon for any system prompt.
import { copyFileSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { cdpBridgeBuild } from './cdp-bridge';

const buildDir = process.env.ELECTROBUN_BUILD_DIR;
const appName = process.env.ELECTROBUN_APP_NAME;
const identifier = process.env.ELECTROBUN_APP_IDENTIFIER;

function helperPlist(executable: string, bundleId: string, name: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleExecutable</key><string>${executable}</string>
  <key>CFBundleIdentifier</key><string>${bundleId}</string>
  <key>CFBundleName</key><string>${name}</string>
  <key>CFBundleDisplayName</key><string>${name}</string>
  <key>CFBundleIconFile</key><string>AppIcon</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleInfoDictionaryVersion</key><string>6.0</string>
  <key>LSUIElement</key><true/>
</dict>
</plist>
`;
}

if (process.platform === 'darwin' && buildDir && appName && identifier) {
  const app = readdirSync(buildDir).find((name) => name.endsWith('.app'));
  const frameworks = app ? join(buildDir, app, 'Contents', 'Frameworks') : '';
  const icon = app ? join(buildDir, app, 'Contents', 'Resources', 'AppIcon.icns') : '';

  if (app && existsSync(frameworks)) {
    for (const helper of readdirSync(frameworks).filter((name) => name.includes('Helper') && name.endsWith('.app'))) {
      const executable = helper.slice(0, -'.app'.length);
      const suffix = executable.replace(/^.*Helper/, '').replace(/[^A-Za-z]/g, '').toLowerCase();
      const bundleId = `${identifier}.helper${suffix ? `.${suffix}` : ''}`;

      const contents = join(frameworks, helper, 'Contents');

      writeFileSync(join(contents, 'Info.plist'), helperPlist(executable, bundleId, appName));

      if (existsSync(icon)) {
        mkdirSync(join(contents, 'Resources'), { recursive: true });
        copyFileSync(icon, join(contents, 'Resources', 'AppIcon.icns'));
      }
    }

    cdpBridgeBuild(join(buildDir, app));
  }
}
