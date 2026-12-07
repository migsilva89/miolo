import { settingsActionSecret } from './settings-action.secret';
import { settingsActionSet } from './settings-action.set';
import { settingsQueryChoices } from './settings-query.choices';
import { settingsQueryGet } from './settings-query.get';
import { settingsQuerySchema } from './settings-query.schema';
import type { SettingsServiceDeps } from '../../types/settings.types';
import type * as ContractsTypes from '@miolo/contracts';

export function makeSettingsService(deps: SettingsServiceDeps) {
  return {
    actions: {
      set: (input: ContractsTypes.SettingsSetInput) => settingsActionSet(deps, input),
      secret: async (input: ContractsTypes.SecretSetInput) => settingsActionSecret(deps, input),
    },
    queries: {
      schema: (target: ContractsTypes.SettingsTarget) => settingsQuerySchema(deps, target),
      get: async (target: ContractsTypes.SettingsTarget) => settingsQueryGet(deps, target),
      choices: async (target: ContractsTypes.SettingsChoicesTarget) => settingsQueryChoices(deps, target),
    },
  };
}

export type SettingsService = ReturnType<typeof makeSettingsService>;
