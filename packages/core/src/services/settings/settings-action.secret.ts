import { instanceSecretKeys } from '../instance/instance.utils';
import { settingsInvalid, settingsModule } from './settings.utils';
import type { SettingsServiceDeps } from '../../types/settings.types';
import type { SecretSetInput } from '@miolo/contracts';

export async function settingsActionSecret(deps: SettingsServiceDeps, { instanceId, key, value }: SecretSetInput): Promise<void> {
  const module = settingsModule(deps, instanceId);

  if (!instanceSecretKeys(module).includes(key)) {
    throw settingsInvalid([{ code: 'custom', path: [key], message: 'Not a secret setting of this module', input: undefined }]);
  }

  await deps.secrets.actions.set({
    instanceId,
    key,
    value,
  });
}
