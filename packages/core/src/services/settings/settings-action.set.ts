import { instanceSecretKeys, instanceStoredSchema } from '../instance/instance.utils';
import { settingsInvalid, settingsModule } from './settings.utils';
import type { SettingsServiceDeps } from '../../types/settings.types';
import type { SettingsSetInput } from '@miolo/contracts';

export function settingsActionSet(deps: SettingsServiceDeps, { instanceId, values }: SettingsSetInput): void {
  const module = settingsModule(deps, instanceId);
  const secretKeys = instanceSecretKeys(module).filter((key) => key in values);

  if (secretKeys.length > 0) {
    throw settingsInvalid(secretKeys.map((key) => ({ code: 'custom', path: [key], message: 'Secret: set it through secrets.set', input: undefined })));
  }

  if (!module.settings && Object.keys(values).length > 0) {
    throw settingsInvalid(Object.keys(values).map((key) => ({ code: 'custom', path: [key], message: 'This module has no settings', input: undefined })));
  }

  const parsed = instanceStoredSchema(module)?.safeParse(values);

  if (parsed && !parsed.success) {
    throw settingsInvalid(parsed.error.issues);
  }

  deps.instances.actions.update({ instanceId, change: (instance) => ({ ...instance, settings: values }) });
}
