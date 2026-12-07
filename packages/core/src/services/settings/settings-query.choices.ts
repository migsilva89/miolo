import { settingsModule } from './settings.utils';
import type { SettingsServiceDeps } from '../../types/settings.types';
import type { SettingsChoicesTarget } from '@miolo/contracts';

export async function settingsQueryChoices(deps: SettingsServiceDeps, { instanceId, key }: SettingsChoicesTarget) {
  const module = settingsModule(deps, instanceId);
  const running = deps.instances.queries.running().find((instance) => instance.context.instanceId === instanceId);

  if (!running || !module.choices) {
    return [];
  }

  return module.choices(running.context, key);
}
