import { BOT_NO_SPACE, botSecretRule } from '@miolo/contracts';
import { Errors } from '@miolo/errors';
import { instanceActionBotSettings } from './instance-action.bot-settings';
import { instanceActionUpdate } from './instance-action.update';
import { instanceQuerySecrets } from './instance-query.secrets';
import { instanceBotFind } from './instance.utils';
import type * as InstanceTypes from '../../types/instance.types';

export async function instanceActionSecretSave(deps: InstanceTypes.InstanceServiceDeps, params: InstanceTypes.InstanceSecretSave): Promise<void> {
  const { instanceId, botId, name, hosts, value, scope } = params;
  botSecretRule.parse({ name, hosts });
  const { bot } = instanceBotFind(deps, { instanceId, botId });

  if (scope === 'bot') {
    await deps.secrets.actions.set({
      instanceId,
      key: `bot.${botId}.${name}`,
      value,
    });
    instanceActionBotSettings(deps, {
      instanceId,
      botId,
      values: { ...bot.values, secrets: [...bot.values.secrets.filter((secret) => secret.name !== name), { name, hosts }] },
    });

    return;
  }

  if (instanceId === BOT_NO_SPACE) {
    throw new Errors.VALIDATION_ERROR({ fields: { scope: { message: 'A bot with no space keeps its secrets for itself.' } } });
  }

  const existing = instanceQuerySecrets(deps, { instanceId, botId }).find((secret) => secret.scope === 'space' && secret.instanceId === instanceId && secret.name === name && !secret.key.startsWith('env.'));

  if (existing) {
    await deps.secrets.actions.set({
      instanceId,
      key: existing.key,
      value,
    });
    return;
  }

  await deps.secrets.actions.set({
    instanceId,
    key: `env.${name}`,
    value,
  });
  instanceActionUpdate(deps, {
    instanceId,
    change: (instance) => ({ ...instance, secrets: [...instance.secrets.filter((secret) => secret.name !== name), { name, hosts }] }),
  });
}
