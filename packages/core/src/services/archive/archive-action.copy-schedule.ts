import { Errors } from '@miolo/errors';
import { archiveCopiesRead, archiveCopiesWrite, archiveCopyFolderProblem } from './archive.utils';
import type * as ArchiveTypes from '../../types/archive.types';
import type * as ContractsTypes from '@miolo/contracts';

export function archiveActionCopySchedule(deps: ArchiveTypes.ArchiveServiceDeps, schedule: ContractsTypes.BackupSchedule): void {
  const copies = archiveCopiesRead(deps.dataDir);
  const isNewFolder = !copies.schedule.on || copies.schedule.folder !== schedule.folder;
  const problem = schedule.on && isNewFolder ? archiveCopyFolderProblem(deps.dataDir, schedule.folder) : null;

  if (problem) {
    throw new Errors.VALIDATION_ERROR({ fields: { folder: { message: problem } } });
  }

  archiveCopiesWrite(deps.dataDir, { ...copies, schedule });
}
