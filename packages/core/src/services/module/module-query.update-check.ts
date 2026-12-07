import { Errors } from '@miolo/errors';
import { moduleGitRun, moduleGitSourcesRead } from './module-git.utils';
import type * as ModuleTypes from '../../types/module.types';
import type { ModuleTarget, ModuleUpdateCheck } from '@miolo/contracts';

export async function moduleQueryUpdateCheck(context: ModuleTypes.ModuleContext, { id }: ModuleTarget): Promise<ModuleUpdateCheck> {
  const source = moduleGitSourcesRead(context.installDir)[id];

  if (!source) {
    throw new Errors.NOT_FOUND({ resource: 'installed module', resourceId: id });
  }

  const listed = await moduleGitRun(['ls-remote', source.url, source.ref ?? 'HEAD'], context.installDir);
  const latest = listed.split(/\s+/u)[0] ?? source.commit;

  return { current: source.commit, latest, hasUpdate: latest !== source.commit };
}
