import { Errors } from '@miolo/errors';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { archiveActionCopy } from './archive-action.copy';
import { ARCHIVE_COPY_INSIDE, ARCHIVE_COPY_UNREACHABLE } from './archive.constants';
import { archiveIsInside, archiveKeysLock } from './archive.utils';
import type * as ArchiveTypes from '../../types/archive.types';
import type * as ContractsTypes from '@miolo/contracts';

export async function archiveActionCopyMake(
  deps: ArchiveTypes.ArchiveServiceDeps,
  { folder, phrase }: ContractsTypes.BackupMakeInput,
): Promise<ContractsTypes.BackupMakeResult> {
  if (!existsSync(folder)) {
    throw new Errors.VALIDATION_ERROR({ fields: { folder: { message: ARCHIVE_COPY_UNREACHABLE } } });
  }

  if (archiveIsInside(deps.dataDir, folder)) {
    throw new Errors.VALIDATION_ERROR({ fields: { folder: { message: ARCHIVE_COPY_INSIDE } } });
  }

  if (phrase === null) {
    return { ...await archiveActionCopy(deps, { folder }), keys: null };
  }

  const found = await Promise.all(deps.secretTargets().map(async (target) => ({ ...target, value: await deps.secretGet(target) })));
  const secrets = found.flatMap(({ value, ...target }) => (value === null ? [] : [{ ...target, value }]));
  const providers = join(deps.dataDir, 'providers.json');
  const keys = archiveKeysLock({ secrets, providers: existsSync(providers) ? readFileSync(providers, 'utf8') : null }, phrase);

  return { ...await archiveActionCopy(deps, { folder, keys }), keys: secrets.length };
}
