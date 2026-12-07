import { configActionWrite } from './config-action.write';
import { configQueryRead } from './config-query.read';
import { configFirst } from './config.utils';
import type * as ConfigTypes from '../../types/config.types';

export function makeConfigService(deps: ConfigTypes.ConfigServiceDeps) {
  return {
    actions: {
      write: (config: ConfigTypes.Config) => configActionWrite(deps, config),
    },
    queries: {
      read: () => configQueryRead(deps),
      first: () => configFirst(),
    },
  };
}

export type ConfigService = ReturnType<typeof makeConfigService>;
