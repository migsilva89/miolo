import { DropdownMenu, ModuleIcon } from '@miolo/ui';
import { Blocks, Ellipsis } from 'lucide-react';
import own from './settings-modules.module.css';
import { settingsModulesLine, settingsModulesTag } from './settings-modules.utils';
import type * as SettingsTypes from '../../types/settings-modules.types';
import type { DropdownItem } from '@miolo/ui';

interface SettingsModuleRowProps {
  module: SettingsTypes.SettingsModulesEntry;
  look: SettingsTypes.SettingsModulesLook | undefined;
  isAllowed: boolean;
  items: DropdownItem[];
}

export function SettingsModuleRow({ module, look, isAllowed, items }: SettingsModuleRowProps) {
  return (
    <div
      className={own.row}
      data-off={module.state !== 'on' || (module.isCustom && !isAllowed) ? true : undefined}
    >
      <span className={own.badge}>
        {look?.icon === undefined || look.icon === null ? <Blocks size={16} /> : (
          <ModuleIcon
            icon={look.icon}
            name={module.name}
            size={18}
          />
        )}
      </span>
      <span className={own.text}>
        <span className={own.name}>{module.name}</span>
        <span
          className={own.line}
          data-broken={module.state === 'broken' || undefined}
        >{settingsModulesLine(module, look, isAllowed)}</span>
      </span>
      <span className={own.tag}>{settingsModulesTag(module)}</span>
      {items.length > 0 ? (
        <DropdownMenu
          items={items}
          label={`${module.name} options`}
          trigger={(
            <button
              aria-label={`${module.name} options`}
              className={own.more}
              type="button"
            >
              <Ellipsis size={16} />
            </button>
          )}
        />
      ) : <span className={own.more} />}
    </div>
  );
}
