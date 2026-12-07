import { Utils } from 'electrobun/main';
import { randomBytes } from 'node:crypto';
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { z } from 'zod';
import { windowUpdateFree } from './window-update-free';
import { windowUpdateStart } from './window-update-start';

const windowUpdatePrepared = z.object({
  schema_version: z.number(),
  identifier: z.string(),
  channel: z.string(),
  version: z.string(),
  hash: z.string(),
  platform: z.string(),
  arch: z.string(),
  retained_tar_path: z.string().default(''),
  staging_path: z.string().default(''),
  recipe_path: z.string().default(''),
  recipe_sha256: z.string().default(''),
});

// Electrobun hands the update to its helper through a Windows scheduled task, and the helper's swap of the app folder
// fails there with AccessDenied; started directly, the same helper and plan swap it. So on Windows Miolo stages the
// plan as Electrobun's updater_handoff.zig does (same files, same plan) and starts the helper itself, then quits.
export function windowUpdateApplyWindows(version: string): () => void {
  const channelRoot = resolve(process.execPath, '..', '..', '..');
  const appBundle = join(channelRoot, 'app');
  const prepared = windowUpdatePrepared.parse(JSON.parse(readFileSync(join(channelRoot, 'self-extraction', '.electrobun-prepared-update.json'), 'utf8')));

  if (prepared.version !== version) {
    throw new Error(`The prepared update is ${prepared.version}, not ${version}`);
  }

  const isStaged = prepared.schema_version === 2;
  const standalone = join(channelRoot, 'uninstall.exe');
  const bundled = join(appBundle, 'Resources', 'uninstall');
  const helperSource = (isStaged ? [bundled, standalone] : [standalone, bundled]).find((path) => existsSync(path));

  if (!helperSource) {
    throw new Error('No Electrobun update helper found');
  }

  const transaction = randomBytes(16).toString('hex');
  const helper = join(tmpdir(), `electrobun-update-${transaction}.exe`);
  const planPath = join(channelRoot, `.electrobun-update-${transaction}.json`);
  const launcherPid = Number(process.env.ELECTROBUN_LAUNCHER_PID);

  copyFileSync(helperSource, helper);

  return () => {
    windowUpdateFree(appBundle, [process.pid, launcherPid]);
    writeFileSync(planPath, JSON.stringify({
      schema_version: prepared.schema_version,
      transaction_id: transaction,
      identifier: prepared.identifier,
      channel: prepared.channel,
      platform: prepared.platform,
      arch: prepared.arch,
      version: prepared.version,
      hash: prepared.hash,
      channel_root: channelRoot,
      app_bundle_path: appBundle,
      retained_tar_path: prepared.retained_tar_path,
      ...(isStaged ? { staging_path: prepared.staging_path, recipe_path: prepared.recipe_path, recipe_sha256: prepared.recipe_sha256 } : {}),
      parent_pid: Number.isSafeInteger(launcherPid) && launcherPid > 0 ? launcherPid : process.pid,
      result_path: join(channelRoot, `.electrobun-update-${transaction}.result.json`),
    }), { flag: 'wx' });

    windowUpdateStart(helper, ['--apply-update', planPath, '--quiet']);
    Utils.quit();
  };
}
