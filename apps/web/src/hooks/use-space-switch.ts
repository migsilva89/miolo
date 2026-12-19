import { useEffect, useState } from 'react';
import { spaceKeyDigit, spaceSwitchable, spaceSwitchTo } from '../components/space/space.utils';
import type { SpaceSwitchMode, SpaceView } from '../types/space.types';
import type { InstanceSummary } from '@miolo/contracts';

export function useSpaceSwitch(instances: InstanceSummary[] | null, view: SpaceView | null, onGo: (next: SpaceView) => void) {
  const [mode, setMode] = useState<SpaceSwitchMode | null>(null);

  const go = (instanceId: string) => {
    const next = spaceSwitchTo(view, instanceId);

    if (next) {
      onGo(next);
    }
  };

  useEffect(() => {
    const spaceKey = (event: KeyboardEvent) => {
      const digit = spaceKeyDigit(event);
      const space = digit === null ? undefined : spaceSwitchable(instances ?? [])[digit - 1];

      if (space) {
        event.preventDefault();
        setMode(null);
        go(space.id);
      } else if (mode === null && event.ctrlKey && event.key === 'Tab' && !event.metaKey && !event.altKey) {
        event.preventDefault();
        setMode('held');
      }
    };

    window.addEventListener('keydown', spaceKey, true);

    return () => window.removeEventListener('keydown', spaceKey, true);
  });

  return { mode, setMode, go };
}
