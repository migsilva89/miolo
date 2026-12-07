import { botSettings } from '@miolo/contracts';
import { existsSync, readFileSync } from 'node:fs';
import { configNoSpaceBot, configSaved, configSchema } from '../../types/config.types';
import { configBotsSplit, configFile } from './config.utils';
import type * as ConfigTypes from '../../types/config.types';

export function configQueryRead({ dataDir }: ConfigTypes.ConfigServiceDeps): ConfigTypes.Config | undefined {
  const file = configFile(dataDir);

  if (!existsSync(file)) {
    return undefined;
  }

  const saved = configSaved.parse(JSON.parse(readFileSync(file, 'utf8')));

  return configSchema.parse({
    ...saved,
    instances: saved.instances.map((instance) => ({ ...instance, ...configBotsSplit(instance.bots, botSettings) })),
    ...configBotsSplit(saved.bots, configNoSpaceBot),
  });
}
