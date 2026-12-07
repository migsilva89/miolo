import type { ModuleStatus } from '@miolo/contracts';

export type SettingsModulesEntry = ModuleStatus[number];

export interface SettingsModulesLook {
  description: string;
  icon: string | null;
}
