import { settingsSchemaResult } from '@miolo/contracts';
import { instanceSecretKeys } from '../instance/instance.utils';
import { moduleSettingsSchema } from '../module/module.utils';
import { settingsModule } from './settings.utils';
import type { SettingsServiceDeps } from '../../types/settings.types';
import type { SettingsSchemaResult, SettingsTarget } from '@miolo/contracts';

export function settingsQuerySchema(deps: SettingsServiceDeps, { instanceId }: SettingsTarget): SettingsSchemaResult {
  const module = settingsModule(deps, instanceId);

  return settingsSchemaResult.parse({
    schema: moduleSettingsSchema(module.settings),
    secretKeys: instanceSecretKeys(module),
  });
}
