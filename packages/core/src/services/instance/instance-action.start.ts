import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { instanceAccount, instanceRefusal, instanceStoredSchema } from './instance.utils';
import type * as InstanceTypes from '../../types/instance.types';

export function instanceActionStart(deps: InstanceTypes.InstanceServiceDeps): InstanceTypes.InstanceState {
  const { dataDir, modules, broken, off, secrets, state } = deps;
  const enabled = state.config.instances.filter((instance) => instance.enabled);

  state.running = [];
  state.problems = [];

  for (const instance of enabled) {
    const isOff = off.has(instance.module);
    const refusal = isOff ? 'Off: modules from outside Miolo are turned off in Settings → Modules' : broken.get(instance.module) ?? instanceRefusal(instance, enabled, modules);
    const module = modules.get(instance.module);

    if (refusal || !module) {
      state.problems.push({
        instanceId: instance.id,
        module: instance.module,
        label: instance.label ?? module?.definition.name ?? instance.module,
        reason: refusal ?? 'not installed',
        isOff,
      });
      continue;
    }

    const instanceDir = join(dataDir, 'instances', instance.id);
    const settings = instanceStoredSchema(module)?.parse(instance.settings) ?? instance.settings;

    mkdirSync(instanceDir, { recursive: true });
    state.running.push({
      module,
      context: {
        instanceId: instance.id,
        label: instance.label ?? module.definition.name,
        settings,
        dataDir: instanceDir,
        secret: async (key) => secrets.queries.get({ instanceId: instance.id, key }),
        account: async (id) => instanceAccount(deps, { instanceId: instance.id, id }),
      },
      bots: instance.bots,
    });
  }

  return state;
}
