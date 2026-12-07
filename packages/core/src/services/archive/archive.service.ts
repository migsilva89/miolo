import { existsSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { archiveActionCopyMake } from './archive-action.copy-make';
import { archiveActionCopyPreview } from './archive-action.copy-preview';
import { archiveActionCopyRestore } from './archive-action.copy-restore';
import { archiveActionCopySchedule } from './archive-action.copy-schedule';
import { archiveActionCopyScheduled } from './archive-action.copy-scheduled';
import { archiveActionExport } from './archive-action.export';
import { archiveActionImport } from './archive-action.import';
import { archiveActionUpload } from './archive-action.upload';
import { archiveQueryCopies } from './archive-query.copies';
import { ARCHIVE_IMPORT_PREFIX, ARCHIVE_IMPORTS } from './archive.constants';
import { archiveCopiesRead, archiveCopyAlone, archiveCopyDue } from './archive.utils';
import type * as ArchiveTypes from '../../types/archive.types';
import type * as ContractsTypes from '@miolo/contracts';

export function makeArchiveService(deps: ArchiveTypes.ArchiveServiceDeps) {
  const guard: ArchiveTypes.ArchiveCopyGuard = { isBusy: false };

  return {
    actions: {
      export: async (input: ContractsTypes.InstanceExportInput) => archiveActionExport(deps, input),
      upload: async (bytes: Uint8Array) => archiveActionUpload(deps, bytes),
      import: async (input: ContractsTypes.InstanceImportInput) => archiveActionImport(deps, input),
      copyMake: async (input: ContractsTypes.BackupMakeInput) => archiveCopyAlone(guard, async () => archiveActionCopyMake(deps, input)),
      copyPreview: async (input: ContractsTypes.BackupFolderInput) => archiveActionCopyPreview(deps, input),
      copyRestore: async (input: ContractsTypes.BackupRestoreInput) => archiveCopyAlone(guard, async () => archiveActionCopyRestore(deps, input)),
      copySchedule: (schedule: ContractsTypes.BackupSchedule) => {
        archiveActionCopySchedule(deps, schedule);

        return archiveQueryCopies(deps);
      },
      copyNow: async () => archiveCopyAlone(guard, async () => archiveActionCopyScheduled(deps)),
      copyTick: async () => {
        if (!guard.isBusy && archiveCopyDue(archiveCopiesRead(deps.dataDir), Date.now())) {
          await archiveCopyAlone(guard, async () => archiveActionCopyScheduled(deps));
        }
      },
      sweep: () => {
        rmSync(join(deps.dataDir, ARCHIVE_IMPORTS), { recursive: true, force: true });

        const instances = join(deps.dataDir, 'instances');
        const left = existsSync(instances) ? readdirSync(instances, { withFileTypes: true }) : [];

        for (const entry of left.filter((each) => each.isDirectory() && each.name.startsWith(ARCHIVE_IMPORT_PREFIX))) {
          rmSync(join(instances, entry.name), { recursive: true, force: true });
        }
      },
    },
    queries: {
      copies: () => archiveQueryCopies(deps),
    },
  };
}

export type ArchiveService = ReturnType<typeof makeArchiveService>;
