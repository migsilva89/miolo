import { settingsValues } from '@miolo/contracts';
import { instanceSecretKeys, instanceStoredSchema } from '../instance/instance.utils';
import { settingsModule } from './settings.utils';
import type { SettingsServiceDeps } from '../../types/settings.types';
import type { SettingsGetResult, SettingsTarget } from '@miolo/contracts';

export async function settingsQueryGet(deps: SettingsServiceDeps, { instanceId }: SettingsTarget): Promise<SettingsGetResult> {
  const module = settingsModule(deps, instanceId);
  const stored = deps.instances.queries.find(instanceId).settings;
  const parsed = instanceStoredSchema(module)?.safeParse(stored);
  const values = settingsValues.parse(parsed?.success ? parsed.data : stored);
  const secretKeys = instanceSecretKeys(module);
  const present = await Promise.all(secretKeys.map(async (key) => [key, await deps.secrets.queries.get({ instanceId, key }) !== null] as const));

  return { values, secrets: Object.fromEntries(present) };
}
