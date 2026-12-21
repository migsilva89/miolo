import { useEffect, useState } from 'react';
import { spaceKeyDigit, spaceSwitchable, spaceSwitchTo } from '../components/space/space.utils';
import type { SpaceView } from '../types/space.types';
import type { InstanceSummary } from '@miolo/contracts';

export function useSpaceSwitch(instances: InstanceSummary[] | null, view: SpaceView | null, onGo: (next: SpaceView) => void) {
  const [isHeld, setIsHeld] = useState(false);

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
        setIsHeld(false);
        go(space.id);
      } else if (!isHeld && event.ctrlKey && event.key === 'Tab' && !event.metaKey && !event.altKey) {
        event.preventDefault();
        setIsHeld(true);
      }
    };

    window.addEventListener('keydown', spaceKey, true);

    return () => window.removeEventListener('keydown', spaceKey, true);
  });

  return { isHeld, setIsHeld, go };
}
