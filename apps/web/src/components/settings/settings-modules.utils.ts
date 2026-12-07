import type * as SettingsTypes from '../../types/settings-modules.types';

export function settingsModulesTag(module: SettingsTypes.SettingsModulesEntry): string {
  if (!module.isCustom) {
    return 'Official';
  }

  return module.installed ? 'From git' : 'Local';
}

export function settingsModulesLine(
  module: SettingsTypes.SettingsModulesEntry,
  look: SettingsTypes.SettingsModulesLook | undefined,
  isAllowed: boolean,
): string {
  if (module.state === 'broken') {
    return `Not loaded: ${module.reason}`;
  }

  if (module.state === 'off' || (module.isCustom && !isAllowed)) {
    return 'Off until modules from outside Miolo are turned on.';
  }

  if (module.reason !== '') {
    return module.reason;
  }

  return look?.description ?? 'No description.';
}
