import { useState } from 'react';
import { settingsNavSide } from '../types/settings.types';
import type { SettingsNavSide } from '../types/settings.types';

const NAV_SIDE_KEY = 'miolo.spaceNav.side';

export function useNavSide() {
  const [side, setSide] = useState<SettingsNavSide>(() => settingsNavSide.parse(localStorage.getItem(NAV_SIDE_KEY)));

  const choose = (next: SettingsNavSide) => {
    localStorage.setItem(NAV_SIDE_KEY, next);
    document.documentElement.dataset.navSide = next;
    setSide(next);
  };

  return { side, choose };
}
