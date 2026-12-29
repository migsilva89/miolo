import { useEffect, useRef, useState } from 'react';

const NAV_CALLS = '[data-calls]';

const NAV_BEYOND_NONE = { above: false, below: false };

function navBeyondFind(list: HTMLElement, side: 'above' | 'below'): HTMLElement | undefined {
  const { top, bottom } = list.getBoundingClientRect();
  const rows = [...list.querySelectorAll<HTMLElement>(NAV_CALLS)];

  return side === 'above'
    ? rows.reverse().find((row) => row.getBoundingClientRect().top < top - 4)
    : rows.find((row) => row.getBoundingClientRect().bottom > bottom + 4);
}

export function useNavBeyond(calling: string) {
  const list = useRef<HTMLDivElement>(null);
  const [beyond, setBeyond] = useState(NAV_BEYOND_NONE);

  useEffect(() => {
    const shown = list.current;

    if (!shown) {
      return undefined;
    }

    const navBeyondLook = () => {
      const next = { above: navBeyondFind(shown, 'above') !== undefined, below: navBeyondFind(shown, 'below') !== undefined };

      setBeyond((current) => (current.above === next.above && current.below === next.below ? current : next));
    };

    const resized = new ResizeObserver(navBeyondLook);

    resized.observe(shown);
    shown.addEventListener('scroll', navBeyondLook, { passive: true });

    return () => {
      resized.disconnect();
      shown.removeEventListener('scroll', navBeyondLook);
    };
  }, [calling]);

  const reach = (side: 'above' | 'below') => {
    if (list.current) {
      navBeyondFind(list.current, side)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  };

  return { list, beyond, reach };
}
