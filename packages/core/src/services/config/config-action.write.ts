import { mkdirSync, writeFileSync } from 'node:fs';
import { configBotsStored, configFile } from './config.utils';
import type * as ConfigTypes from '../../types/config.types';

export function configActionWrite({ dataDir }: ConfigTypes.ConfigServiceDeps, { instances, bots, unreadBots, ...config }: ConfigTypes.Config): void {
  const stored = {
    ...config,
    instances: instances.map(({ bots: spaceBots, unreadBots: spaceUnread, ...instance }) => ({ ...instance, bots: configBotsStored(spaceBots, spaceUnread) })),
    bots: configBotsStored(bots, unreadBots),
  };

  mkdirSync(dataDir, { recursive: true });
  writeFileSync(configFile(dataDir), `${JSON.stringify(stored, null, 2)}\n`);
}
