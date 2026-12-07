import { moduleGitSourcesRead } from './module-git.utils';
import type * as ModuleTypes from '../../types/module.types';
import type { ModuleStatus } from '@miolo/contracts';

export function moduleQueryStatus({ state: { found, errors }, installDir, examples }: ModuleTypes.ModuleContext): ModuleStatus {
  const { modules, broken, off, sources } = found;
  const installed = moduleGitSourcesRead(installDir);

  return [...sources.entries()].map(([id, { dir, isCustom }]) => {
    const module = modules.get(id);
    const isOff = off.has(id);

    const common = {
      id,
      name: module?.definition.name ?? id,
      dir,
      isCustom,
      installed: installed[id] ?? null,
      isExample: !isCustom || examples().includes(id),
    };

    if (module) {
      return { ...common, state: 'on' as const, reason: errors.has(id) ? `The last reload failed, the earlier version still runs: ${errors.get(id) ?? ''}` : '' };
    }

    return isOff ? { ...common, state: 'off' as const, reason: 'Modules from outside Miolo are turned off' } : { ...common, state: 'broken' as const, reason: broken.get(id) ?? '' };
  }).sort((left, right) => Number(left.isCustom) - Number(right.isCustom) || left.name.localeCompare(right.name));
}
