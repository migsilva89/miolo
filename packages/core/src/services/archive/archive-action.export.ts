import { Errors } from '@miolo/errors';
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { ARCHIVE_EXTENSION, ARCHIVE_MANIFEST, ARCHIVE_OFF_CHATS } from './archive.constants';
import { archiveFolderEntries } from './archive.utils';
import type * as ArchiveTypes from '../../types/archive.types';
import type * as ConfigTypes from '../../types/config.types';
import type * as ContractsTypes from '@miolo/contracts';

export async function archiveActionExport(
  deps: ArchiveTypes.ArchiveServiceDeps,
  { instanceId, chats }: ContractsTypes.InstanceExportInput,
): Promise<ContractsTypes.InstanceExportResult> {
  const { place: _place, folder: _folder, unreadBots: _unread, ...space } = deps.space(instanceId);

  if (!chats && !space.enabled) {
    throw new Errors.VALIDATION_ERROR({ fields: { chats: { message: ARCHIVE_OFF_CHATS } } });
  }

  const module = deps.modules().get(space.module)?.definition;
  const botIds = Object.keys(space.bots);
  const plans = chats ? [] : await Promise.all(botIds.map(async (botId) => [botId, await deps.plans({ instanceId, botId })] as const));

  const manifest: ConfigTypes.ConfigArchive = {
    format: 1,
    kind: 'space',
    mioloVersion: deps.version,
    exportedAt: new Date().toISOString(),
    module: { id: space.module, version: module?.version ?? '0.0.0' },
    space: { ...space, unreadBots: {} },
    chats,
    bots: Object.fromEntries(plans),
  };

  const { entries, leftOut } = await archiveFolderEntries(join(deps.dataDir, 'instances', instanceId), chats);
  const dir = deps.saveDir();
  const stem = (space.label ?? module?.name ?? space.module).replace(/[\\/:*?"<>|]/gu, '-').trim() || space.id;
  let target = join(dir, `${stem}${ARCHIVE_EXTENSION}`);

  for (let copy = 1; existsSync(target); copy += 1) {
    target = join(dir, `${stem} (${copy})${ARCHIVE_EXTENSION}`);
  }

  mkdirSync(dir, { recursive: true });
  await Bun.write(target, new Bun.Archive({ [ARCHIVE_MANIFEST]: JSON.stringify(manifest, null, 2), ...entries }, { compress: 'gzip' }));
  deps.showFile(target);

  return { path: target, leftOut };
}
