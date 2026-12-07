import { useLayoutEffect } from 'react';
import type { RefObject } from 'react';

const HOME_INSIDE = { top: 60, edge: 8 };

export function useHomeInside(slots: RefObject<Map<string, HTMLDivElement>>) {
  useLayoutEffect(() => {
    const homeInsideNudge = () => {
      for (const node of slots.current.values()) {
        node.style.translate = '';

        const box = node.getBoundingClientRect();
        const top = Math.min(box.top, ...[...node.querySelectorAll('[data-home-above]')].map((above) => above.getBoundingClientRect().top));
        const dx = Math.max(HOME_INSIDE.edge - box.left, 0) - Math.max(box.right - innerWidth + HOME_INSIDE.edge, 0);
        const dy = Math.max(HOME_INSIDE.top - top, 0) - Math.max(box.bottom - innerHeight + HOME_INSIDE.edge, 0);

        node.style.translate = dx === 0 && dy === 0 ? '' : `${dx}px ${dy}px`;
      }
    };

    homeInsideNudge();
    addEventListener('resize', homeInsideNudge);

    return () => removeEventListener('resize', homeInsideNudge);
  });
}
