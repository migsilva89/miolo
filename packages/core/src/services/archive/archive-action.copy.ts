import { Errors } from '@miolo/errors';
import { existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { ARCHIVE_COPY_KIND, ARCHIVE_COPY_LEFT_OUT, ARCHIVE_COPY_LEFT_OUT_PREFIX, ARCHIVE_COPY_PARTIAL, ARCHIVE_COPY_REBUILT, ARCHIVE_DATA, ARCHIVE_KEYS, ARCHIVE_MANIFEST } from './archive.constants';
import { archiveCopyCheck, archiveCopyName, archiveHash, archiveIsSqlite, archiveSqliteCopy, archiveWalk } from './archive.utils';
import type * as ArchiveTypes from '../../types/archive.types';
import type * as ConfigTypes from '../../types/config.types';

export async function archiveActionCopy(
  deps: ArchiveTypes.ArchiveServiceDeps,
  { folder, keys, scheduledBy }: ArchiveTypes.ArchiveCopyParams,
): Promise<ArchiveTypes.ArchiveCopyMade> {
  const at = new Date();
  let name = archiveCopyName(at);

  for (let copy = 2; existsSync(join(folder, name)); copy += 1) {
    name = `${archiveCopyName(at)} (${copy})`;
  }

  const partial = join(folder, `${name}${ARCHIVE_COPY_PARTIAL}`);
  const leftOut: string[] = [];

  const files = archiveWalk(deps.dataDir, [], {
    chats: true,
    leftOut,
    isKept: ([first = '']) => !ARCHIVE_COPY_LEFT_OUT.includes(first) && !first.startsWith(ARCHIVE_COPY_LEFT_OUT_PREFIX),
    rebuilt: ARCHIVE_COPY_REBUILT,
  });

  const archiveCopyEach = async (left: string[][], done: ArchiveTypes.ArchiveCopied): Promise<ArchiveTypes.ArchiveCopied> => {
    if (left.length === 0) {
      return done;
    }

    const [parts = [], ...rest] = left;

    const from = join(deps.dataDir, ...parts);
    const to = join(partial, ARCHIVE_DATA, ...parts);

    if (!existsSync(from)) {
      return archiveCopyEach(rest, done);
    }

    mkdirSync(dirname(to), { recursive: true });

    if (archiveIsSqlite(from)) {
      archiveSqliteCopy(from, to);
    } else {
      await Bun.write(to, Bun.file(from));
    }

    done.push({ path: parts.join('/'), ...await archiveHash(to) });

    return archiveCopyEach(rest, done);
  };

  mkdirSync(partial, { recursive: true });

  try {
    const copied = await archiveCopyEach(files, []);

    if (keys !== undefined) {
      writeFileSync(join(partial, ARCHIVE_KEYS), keys);
    }

    const manifest: ConfigTypes.ConfigCopyManifest = {
      format: 1,
      kind: ARCHIVE_COPY_KIND,
      mioloVersion: deps.version,
      createdAt: at.toISOString(),
      keys: keys === undefined ? null : await archiveHash(join(partial, ARCHIVE_KEYS)),
      files: copied,
      scheduledBy,
    };

    writeFileSync(join(partial, ARCHIVE_MANIFEST), JSON.stringify(manifest, null, 2));

    const problem = await archiveCopyCheck(partial, manifest);

    if (problem) {
      throw new Errors.CONFLICT({ internal: `The copy failed its check: ${problem}.` });
    }

    renameSync(partial, join(folder, name));

    return { path: join(folder, name), files: copied.length, bytes: copied.reduce((sum, file) => sum + file.size, 0), leftOut };
  } catch (error) {
    rmSync(partial, { recursive: true, force: true });
    throw error;
  }
}
