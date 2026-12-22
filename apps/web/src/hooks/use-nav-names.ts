import { useState } from 'react';
import { settingsNavNames } from '../types/settings.types';
import type { SettingsNavNames } from '../types/settings.types';

const NAV_NAMES_KEY = 'miolo.spaceNav.names';

export function useNavNames() {
  const [names, setNames] = useState<SettingsNavNames>(() => settingsNavNames.parse(localStorage.getItem(NAV_NAMES_KEY)));

  const choose = (next: SettingsNavNames) => {
    localStorage.setItem(NAV_NAMES_KEY, next);
    document.documentElement.dataset.navNames = next;
    setNames(next);
  };

  return { names, choose };
}
