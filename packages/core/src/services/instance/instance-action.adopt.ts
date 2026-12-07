import { Errors } from '@miolo/errors';
import { renameSync } from 'node:fs';
import { join } from 'node:path';
import { instanceActionStart } from './instance-action.start';
import { instanceAddProblem, instanceFreeId, instanceSave } from './instance.utils';
import type * as InstanceTypes from '../../types/instance.types';

export function instanceActionAdopt(deps: InstanceTypes.InstanceServiceDeps, { space, dir }: InstanceTypes.InstanceAdoptParams): string {
  const problem = instanceAddProblem(deps, space.module);

  if (problem) {
    throw new Errors.CONFLICT({ internal: problem });
  }

  const instanceId = instanceFreeId(deps, space.id);
  const known = new Set([instanceId, ...deps.state.config.instances.map((instance) => instance.id)]);
  const bots = Object.fromEntries(Object.entries(space.bots).map(([botId, bot]) => [botId, { ...bot, spaces: bot.spaces.filter((id) => known.has(id)) }]));

  renameSync(dir, join(deps.dataDir, 'instances', instanceId));
  instanceSave(deps, {
    ...deps.state.config,
    instances: [...deps.state.config.instances, { ...space, id: instanceId, bots, unreadBots: {} }],
  });
  instanceActionStart(deps);

  return instanceId;
}
