import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { ARCHIVE_EXTENSION, ARCHIVE_IMPORTS } from './archive.constants';
import { archiveRead } from './archive.utils';
import type * as ArchiveTypes from '../../types/archive.types';
import type * as ContractsTypes from '@miolo/contracts';

export async function archiveActionUpload(deps: ArchiveTypes.ArchiveServiceDeps, bytes: Uint8Array): Promise<ContractsTypes.InstanceImportPreview> {
  const { manifest } = await archiveRead(bytes);
  const importId = crypto.randomUUID();
  const dir = join(deps.dataDir, ARCHIVE_IMPORTS);
  const installed = deps.modules().get(manifest.module.id)?.definition ?? null;

  mkdirSync(dir, { recursive: true });
  await Bun.write(join(dir, `${importId}${ARCHIVE_EXTENSION}`), bytes);

  return {
    importId,
    label: manifest.space.label ?? installed?.name ?? manifest.module.id,
    module: {
      id: manifest.module.id,
      name: installed?.name ?? null,
      version: manifest.module.version,
      installed: installed?.version ?? null,
    },
    bots: Object.values(manifest.space.bots).map((bot) => ({
      name: bot.name,
      isUnasked: bot.permission === 'auto' || bot.permission === 'full' || bot.permission === 'bypass' || bot.computer || bot.chrome,
    })),
    chats: manifest.chats,
    problem: deps.addProblem(manifest.module.id),
  };
}
