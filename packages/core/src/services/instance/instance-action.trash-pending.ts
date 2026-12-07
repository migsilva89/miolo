import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { configTrashPending } from '../../types/config.types';
import { INSTANCE_TRASH_PENDING } from './instance.constants';
import type * as InstanceTypes from '../../types/instance.types';

export function instanceActionTrashPending({ dataDir }: Pick<InstanceTypes.InstanceServiceDeps, 'dataDir'>): void {
  const list = join(dataDir, INSTANCE_TRASH_PENDING);

  if (!existsSync(list)) {
    return;
  }

  const left = configTrashPending.parse(JSON.parse(readFileSync(list, 'utf8'))).filter(({ from, to }) => {
    try {
      if (existsSync(dirname(to))) {
        renameSync(from, to);
      } else {
        rmSync(from, { recursive: true, force: true });
      }

      return false;
    } catch {
      return existsSync(from);
    }
  });

  if (left.length > 0) {
    writeFileSync(list, JSON.stringify(left));
  } else {
    rmSync(list, { force: true });
  }
}
