import { errorsReason } from '@miolo/errors';
import { randomUUID } from 'node:crypto';
import { readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { configCopyManifest } from '../../types/config.types';
import { archiveActionCopy } from './archive-action.copy';
import { ARCHIVE_MANIFEST } from './archive.constants';
import { archiveCopiesRead, archiveCopiesWrite, archiveCopyFolderProblem, archiveReadJson } from './archive.utils';
import type * as ArchiveTypes from '../../types/archive.types';
import type * as ContractsTypes from '@miolo/contracts';

export async function archiveActionCopyScheduled(deps: ArchiveTypes.ArchiveServiceDeps): Promise<ContractsTypes.BackupLast> {
  const copies = archiveCopiesRead(deps.dataDir);
  const owner = copies.owner ?? randomUUID();
  const { folder, keep } = copies.schedule;
  const at = Date.now();
  const failed = { at, isOk: false, path: null, files: 0, bytes: 0 };

  const archiveMake = async (into: string): Promise<ContractsTypes.BackupLast> => {
    const made = await archiveActionCopy(deps, { folder: into, scheduledBy: owner });

    const ours = readdirSync(into, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .flatMap((entry) => {
        const manifest = archiveReadJson(join(into, entry.name, ARCHIVE_MANIFEST), configCopyManifest);

        return manifest?.scheduledBy === owner ? [{ path: join(into, entry.name), at: Date.parse(manifest.createdAt) }] : [];
      })
      .sort((one, other) => other.at - one.at);

    for (const old of ours.slice(keep)) {
      try {
        rmSync(old.path, { recursive: true, force: true });
      } catch {
        break;
      }
    }

    return {
      at,
      isOk: true,
      path: made.path,
      files: made.files,
      bytes: made.bytes,
      error: null,
    };
  };

  const problem = archiveCopyFolderProblem(deps.dataDir, folder);

  const last = problem !== null || folder === null
    ? { ...failed, error: problem }
    : await archiveMake(folder).catch((error: unknown) => ({ ...failed, error: errorsReason(error) }));

  const fresh = archiveCopiesRead(deps.dataDir);

  archiveCopiesWrite(deps.dataDir, {
    ...fresh,
    owner,
    last,
    lastGoodAt: last.isOk ? at : fresh.lastGoodAt,
  });

  return last;
}
