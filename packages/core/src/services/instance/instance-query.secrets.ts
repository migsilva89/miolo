import { moduleSettingsSchema } from '../module/module.utils';
import { instanceBotFind, instanceRunningOf } from './instance.utils';
import type * as InstanceTypes from '../../types/instance.types';

export function instanceQuerySecrets(deps: InstanceTypes.InstanceServiceDeps, params: InstanceTypes.InstanceBotParams): InstanceTypes.InstanceSecret[] {
  const { instanceId, botId } = params;
  const { bot } = instanceBotFind(deps, params);
  const managed = [instanceId, ...bot.values.spaces.filter((id) => id !== instanceId)];

  const space = managed.flatMap((spaceId) => {
    const running = instanceRunningOf(deps, spaceId);

    if (!running) {
      return [];
    }

    const { properties = {} } = moduleSettingsSchema(running.module.settings);
    const saved = deps.state.config.instances.find((instance) => instance.id === spaceId)?.secrets ?? [];

    return [
      ...Object.entries(properties).flatMap(([key, property]) => (property.secret && property.env && property.hosts
        ? [{ name: property.env, hosts: property.hosts, key }]
        : [])),
      ...saved.map(({ name, hosts }) => ({ name, hosts, key: `env.${name}` })),
    ].map((secret) => ({ ...secret, instanceId: spaceId, scope: 'space' as const, qualified: `${secret.name}@${spaceId}` }));
  });

  const own = bot.values.secrets.map(({ name, hosts }) => ({
    name,
    hosts,
    instanceId,
    key: `bot.${botId}.${name}`,
    scope: 'bot' as const,
    qualified: `${name}@${instanceId}/${botId}`,
  }));

  const visible = space.filter((secret, index) => !own.some((mine) => mine.name === secret.name)
    && space.findIndex((other) => other.name === secret.name) === index);

  return [...own, ...visible];
}
