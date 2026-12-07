import { Errors } from '@miolo/errors';
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { ARCHIVE_EXTENSION, ARCHIVE_IMPORT_PREFIX, ARCHIVE_IMPORTS } from './archive.constants';
import { archiveRead } from './archive.utils';
import type * as ArchiveTypes from '../../types/archive.types';
import type * as ContractsTypes from '@miolo/contracts';

export async function archiveActionImport(deps: ArchiveTypes.ArchiveServiceDeps, { importId }: ContractsTypes.InstanceImportInput): Promise<string> {
  const upload = join(deps.dataDir, ARCHIVE_IMPORTS, `${importId}${ARCHIVE_EXTENSION}`);

  if (!existsSync(upload)) {
    throw new Errors.NOT_FOUND({ resource: 'import', resourceId: importId });
  }

  const { manifest, files } = await archiveRead(await Bun.file(upload).bytes());
  const problem = deps.addProblem(manifest.module.id);

  if (problem) {
    throw new Errors.CONFLICT({ internal: problem });
  }

  const instances = join(deps.dataDir, 'instances');

  mkdirSync(instances, { recursive: true });

  const dir = mkdtempSync(join(instances, ARCHIVE_IMPORT_PREFIX));
  let instanceId: string;

  try {
    await Promise.all([...files].map(async ([name, file]) => Bun.write(join(dir, ...name.split('/')), file)));
    instanceId = deps.adopt({ space: manifest.space, dir });
  } catch (error) {
    rmSync(dir, { recursive: true, force: true });
    throw error;
  }

  rmSync(upload, { force: true });

  if (!manifest.chats) {
    await Promise.all(Object.entries(manifest.bots)
      .filter(([botId]) => botId in manifest.space.bots)
      .map(async ([botId, plans]) => deps.restorePlans({
        instanceId,
        botId,
        plans,
      })));
  }

  return instanceId;
}
