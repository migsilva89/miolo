import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { configCopyManifest, configCopyPeek } from '../../types/config.types';
import { ARCHIVE_COPY_NOT_A_COPY, ARCHIVE_DATA, ARCHIVE_KEYS, ARCHIVE_MANIFEST } from './archive.constants';
import { archiveCopyCheck, archiveReadJson } from './archive.utils';
import type * as ArchiveTypes from '../../types/archive.types';
import type * as ContractsTypes from '@miolo/contracts';

export async function archiveActionCopyPreview(
  deps: ArchiveTypes.ArchiveServiceDeps,
  { folder }: ContractsTypes.BackupFolderInput,
): Promise<ContractsTypes.BackupPreview> {
  const preview: ContractsTypes.BackupPreview = {
    folder,
    createdAt: '',
    mioloVersion: '',
    spaces: [],
    bots: [],
    hasKeys: existsSync(join(folder, ARCHIVE_KEYS)),
    isHereUsed: deps.isUsed(),
    problem: null,
  };

  const manifest = archiveReadJson(join(folder, ARCHIVE_MANIFEST), configCopyManifest);

  if (!manifest) {
    return { ...preview, problem: ARCHIVE_COPY_NOT_A_COPY };
  }

  const found = { ...preview, createdAt: manifest.createdAt, mioloVersion: manifest.mioloVersion };

  if (Bun.semver.order(manifest.mioloVersion, deps.version) > 0) {
    return { ...found, problem: `This copy was made by Miolo ${manifest.mioloVersion}, newer than this one (${deps.version}). Update Miolo first.` };
  }

  const damage = await archiveCopyCheck(folder, manifest);

  if (damage) {
    return { ...found, problem: `This copy is damaged: ${damage}.` };
  }

  const config = archiveReadJson(join(folder, ARCHIVE_DATA, 'miolo.json'), configCopyPeek) ?? { instances: [], bots: {} };

  return {
    ...found,
    spaces: config.instances.map((instance) => instance.label ?? instance.module),
    bots: [...config.instances.flatMap((instance) => Object.values(instance.bots)), ...Object.values(config.bots)].map((bot) => bot.name),
  };
}
