import { ARCHIVE_RESTORED_SHOWN_MS } from './archive.constants';
import { archiveCopiesRead, archiveRestored } from './archive.utils';
import type * as ArchiveTypes from '../../types/archive.types';
import type * as ContractsTypes from '@miolo/contracts';

export function archiveQueryCopies(deps: ArchiveTypes.ArchiveServiceDeps): ContractsTypes.BackupState {
  const { schedule, last } = archiveCopiesRead(deps.dataDir);

  return { restored: archiveRestored(deps.dataDir, Date.now() - ARCHIVE_RESTORED_SHOWN_MS), schedule, last };
}
