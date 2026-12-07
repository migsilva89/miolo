import { Errors } from '@miolo/errors';
import { existsSync } from 'node:fs';
import { basename } from 'node:path';
import { moduleDirs, moduleFile, moduleLoad, moduleRoot } from './module.utils';
import type * as ModuleTypes from '../../types/module.types';

export function moduleLifecycleDirs(roots: string[]): string[] {
  return roots.map(moduleRoot).filter((root) => existsSync(root))
    .flatMap((root) => (moduleFile(root, 'module') ? [root] : moduleDirs(root)))
    .filter((dir) => moduleFile(dir, 'module'));
}

export async function moduleLifecycleQueued<Result>(state: ModuleTypes.ModuleServiceState, task: () => Promise<Result>): Promise<Result> {
  const run = state.queue.then(task);

  state.queue = run.then(() => undefined, () => undefined);

  return run;
}

export function moduleLifecycleIdOf({ found }: ModuleTypes.ModuleServiceState, dir: string): string | undefined {
  return [...found.sources.entries()].find(([, source]) => source.dir === dir)?.[0];
}

export async function moduleLifecycleLoad(deps: ModuleTypes.ModuleServiceDeps, state: ModuleTypes.ModuleServiceState, dir: string): Promise<string | null> {
  const { modules, broken, off, sources } = state.found;
  const isCustom = deps.isCustom(dir);
  const known = moduleLifecycleIdOf(state, dir) ?? basename(dir);

  if (isCustom && !state.isCustomAllowed) {
    off.add(known);
    sources.set(known, { dir, isCustom });

    return null;
  }

  try {
    const module = await moduleLoad(dir, deps, async (id) => {
      await state.queue;

      return modules.get(id);
    });

    if (!module) {
      return 'module.ts is missing';
    }

    const { id, requirements } = module.definition;
    const existing = modules.get(id);

    if (requirements?.miolo && !Bun.semver.satisfies(deps.version, requirements.miolo)) {
      await module.stop?.();

      throw new Errors.INTERNAL_ERROR({ internal: `it needs Miolo ${requirements.miolo}, and this is ${deps.version}` });
    }

    if (existing && existing.dir !== dir) {
      await module.stop?.();
      broken.set(id, `found twice: ${existing.dir} and ${dir}`);

      return broken.get(id) ?? null;
    }

    const previous = known === id ? undefined : modules.get(known);

    for (const old of [known, basename(dir)]) {
      sources.delete(old);
      broken.delete(old);
      off.delete(old);
    }

    if (previous?.dir === dir) {
      modules.delete(known);
      await previous.stop?.();
    }

    await existing?.stop?.();
    sources.set(id, { dir, isCustom });
    modules.set(id, module);
    broken.delete(id);
    state.errors.delete(id);

    return null;
  } catch (error) {
    const reason = error instanceof Errors.INTERNAL_ERROR ? error.internal : String(error);

    if (!modules.has(known)) {
      sources.set(known, { dir, isCustom });
      broken.set(known, `did not load: ${reason}`);
    }

    state.errors.set(known, reason);

    return reason;
  }
}

export async function moduleLifecycleAttempt<Value>(task: () => Promise<Value>): Promise<{ value: Value | null; error: string | null }> {
  try {
    return { value: await task(), error: null };
  } catch (error) {
    return { value: null, error: error instanceof Errors.INTERNAL_ERROR ? error.internal : String(error) };
  }
}
