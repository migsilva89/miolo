import { Errors } from '@miolo/errors';
import { existsSync, mkdirSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { configCopyManifest, configRestoreRequest } from '../../types/config.types';
import {
  ARCHIVE_COPY_LEFT_OUT_PREFIX,
  ARCHIVE_COPY_NOT_A_COPY,
  ARCHIVE_DATA,
  ARCHIVE_MANIFEST,
  ARCHIVE_RESTORE_BEFORE,
  ARCHIVE_RESTORE_KEEP_LOCAL,
  ARCHIVE_RESTORE_PROVIDERS,
  ARCHIVE_RESTORE_REQUEST,
  ARCHIVE_RESTORE_STAGING,
  ARCHIVE_RESTORED,
} from './archive.constants';
import { archiveCopyCheck, archiveCopyName, archiveReadJson, archiveRenameRetry, archiveUndoTarget } from './archive.utils';
import type * as ArchiveTypes from '../../types/archive.types';
import type * as ContractsTypes from '@miolo/contracts';

export async function archiveActionRestorePending(deps: Pick<ArchiveTypes.ArchiveServiceDeps, 'dataDir' | 'secretGet' | 'secretSet'>): Promise<void> {
  const { dataDir } = deps;
  const request = archiveReadJson(join(dataDir, ARCHIVE_RESTORE_REQUEST), configRestoreRequest);

  if (!request) {
    return;
  }

  const { from, undo } = request;
  const staging = `${dataDir}${ARCHIVE_RESTORE_STAGING}`;
  const stamp = `${dataDir}${ARCHIVE_RESTORE_BEFORE}${archiveCopyName(new Date()).replace(/^Miolo /u, '')}`;
  let before = stamp;

  for (let copy = 2; existsSync(before); copy += 1) {
    before = `${stamp} (${copy})`;
  }

  const archiveRestoreNote = (dir: string, restored: ContractsTypes.BackupRestored) => {
    const file = join(dir, ...ARCHIVE_RESTORED);

    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify(restored, null, 2));
  };

  const archiveRestoreFiles = async (left: string[]): Promise<void> => {
    if (left.length === 0) {
      return;
    }

    const [path = '', ...rest] = left;
    const to = join(staging, ...path.split('/'));

    mkdirSync(dirname(to), { recursive: true });
    await Bun.write(to, Bun.file(join(from, ARCHIVE_DATA, ...path.split('/'))));
    await archiveRestoreFiles(rest);
  };

  const archiveRestoreUndo = async (isGivenUp: boolean) => {
    await Promise.all(undo.map(async (secret) => {
      if (isGivenUp) {
        await deps.secretSet(secret, await deps.secretGet(archiveUndoTarget(secret)));
      }

      await deps.secretSet(archiveUndoTarget(secret), null);
    }));
  };

  const archiveRestoreLater = (error: string) => {
    rmSync(staging, { recursive: true, force: true });
    archiveRestoreNote(dataDir, {
      at: Date.now(),
      from,
      before: null,
      error: `${error} Miolo tries again at its next start.`,
    });
  };

  const manifest = archiveReadJson(join(from, ARCHIVE_MANIFEST), configCopyManifest);
  const damage = manifest ? await archiveCopyCheck(from, manifest) : ARCHIVE_COPY_NOT_A_COPY;

  if (!manifest || damage) {
    rmSync(join(dataDir, ARCHIVE_RESTORE_REQUEST), { force: true });
    rmSync(join(dataDir, ARCHIVE_RESTORE_PROVIDERS), { force: true });
    await archiveRestoreUndo(true);
    archiveRestoreNote(dataDir, {
      at: Date.now(),
      from,
      before: null,
      error: manifest ? `The copy is damaged: ${damage}.` : ARCHIVE_COPY_NOT_A_COPY,
    });

    return;
  }

  try {
    rmSync(staging, { recursive: true, force: true });
    await archiveRestoreFiles(manifest.files.map((file) => file.path));
    await archiveRenameRetry(dataDir, before);
  } catch (error) {
    archiveRestoreLater(error instanceof Errors.CONFLICT ? error.internal : String(error));

    return;
  }

  try {
    renameSync(staging, dataDir);
  } catch (error) {
    renameSync(before, dataDir);
    archiveRestoreLater(String(error));

    return;
  }

  rmSync(join(before, ARCHIVE_RESTORE_REQUEST), { force: true });

  const isSignInCarried = existsSync(join(before, ARCHIVE_RESTORE_PROVIDERS));
  const local = readdirSync(before).filter((name) => ARCHIVE_RESTORE_KEEP_LOCAL.includes(name) || name.startsWith(ARCHIVE_COPY_LEFT_OUT_PREFIX));

  for (const name of local.filter((kept) => !isSignInCarried || kept !== 'providers.json')) {
    renameSync(join(before, name), join(dataDir, name));
  }

  if (isSignInCarried) {
    renameSync(join(before, ARCHIVE_RESTORE_PROVIDERS), join(dataDir, 'providers.json'));
  }

  await archiveRestoreUndo(false);
  archiveRestoreNote(dataDir, {
    at: Date.now(),
    from,
    before,
    error: null,
  });
}
