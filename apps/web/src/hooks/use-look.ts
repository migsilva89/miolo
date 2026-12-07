import { useState } from 'react';
import { settingsLook } from '../types/settings.types';
import type { SettingsLook } from '../types/settings.types';

const LOOK_KEY = 'miolo.look';

export function useLook() {
  const [look, setLook] = useState<SettingsLook>(() => settingsLook.parse(localStorage.getItem(LOOK_KEY)));

  const choose = (next: SettingsLook) => {
    localStorage.setItem(LOOK_KEY, next);
    document.documentElement.dataset.look = next;
    setLook(next);
  };

  return { look, choose };
}
