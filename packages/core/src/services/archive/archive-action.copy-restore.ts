import { Errors } from '@miolo/errors';
import { existsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { archiveActionCopy } from './archive-action.copy';
import { archiveActionCopyPreview } from './archive-action.copy-preview';
import { ARCHIVE_KEYS, ARCHIVE_KEYS_WRONG, ARCHIVE_RESTORE_PROVIDERS, ARCHIVE_RESTORE_REQUEST } from './archive.constants';
import { archiveIsInside, archiveKeysOpen, archiveUndoTarget } from './archive.utils';
import type * as ArchiveTypes from '../../types/archive.types';
import type * as ConfigTypes from '../../types/config.types';
import type * as ContractsTypes from '@miolo/contracts';

export async function archiveActionCopyRestore(
  deps: ArchiveTypes.ArchiveServiceDeps,
  { folder, phrase }: ContractsTypes.BackupRestoreInput,
): Promise<ContractsTypes.BackupRestoreResult> {
  const preview = await archiveActionCopyPreview(deps, { folder });

  if (preview.problem) {
    throw new Errors.VALIDATION_ERROR({ fields: { folder: { message: preview.problem } } });
  }

  const keys = preview.hasKeys && phrase !== null ? archiveKeysOpen(join(folder, ARCHIVE_KEYS), phrase) : null;

  if (preview.hasKeys && phrase !== null && !keys) {
    throw new Errors.VALIDATION_ERROR({ fields: { phrase: { message: ARCHIVE_KEYS_WRONG } } });
  }

  const beside = dirname(folder);
  const target = existsSync(beside) && !archiveIsInside(deps.dataDir, beside) ? beside : deps.saveDir();
  const safetyCopy = preview.isHereUsed ? (await archiveActionCopy(deps, { folder: target })).path : null;
  const undo = keys?.secrets.map(({ instanceId, key }) => ({ instanceId, key })) ?? [];
  const request: ConfigTypes.ConfigRestoreRequest = { from: folder, at: Date.now(), undo };

  if (keys) {
    await Promise.all(undo.map(async (secret) => deps.secretSet(archiveUndoTarget(secret), await deps.secretGet(secret))));
    await Promise.all(keys.secrets.map(async ({ value, ...secret }) => deps.secretSet(secret, value)));

    if (keys.providers !== null) {
      writeFileSync(join(deps.dataDir, ARCHIVE_RESTORE_PROVIDERS), keys.providers);
    }
  }

  writeFileSync(join(deps.dataDir, ARCHIVE_RESTORE_REQUEST), JSON.stringify(request));
  deps.restart();

  return { safetyCopy };
}
