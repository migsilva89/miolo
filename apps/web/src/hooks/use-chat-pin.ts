import { useEffect, useRef, useState } from 'react';
import type { UIEvent } from 'react';

const CHAT_PIN_BOTTOM_PX = 48;

const CHAT_PIN_USER_MS = 400;

const CHAT_PIN_UP_KEYS = new Set(['ArrowUp', 'PageUp', 'Home']);

export function useChatPin() {
  const thread = useRef<HTMLDivElement>(null);
  const [isPinned, setIsPinned] = useState(true);
  const pinned = useRef(true);
  const lastTop = useRef(0);
  const touchedAt = useRef(0);
  const grabbing = useRef(false);

  const chatPinGlide = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');

  const toLatest = () => {
    const node = thread.current;

    pinned.current = true;
    setIsPinned(true);
    node?.scrollTo({ top: node.scrollHeight, behavior: chatPinGlide() });
  };

  const release = () => {
    pinned.current = false;
    setIsPinned(false);
  };

  const onScroll = (event: UIEvent<HTMLDivElement>) => {
    const node = event.currentTarget;
    const isNearBottom = node.scrollHeight - node.scrollTop - node.clientHeight < CHAT_PIN_BOTTOM_PX;
    const isUp = node.scrollTop < lastTop.current && (grabbing.current || Date.now() - touchedAt.current < CHAT_PIN_USER_MS);

    lastTop.current = node.scrollTop;

    if (isNearBottom || isUp) {
      pinned.current = isNearBottom;
      setIsPinned(isNearBottom);
    }
  };

  useEffect(() => {
    const node = thread.current;
    const content = node?.firstElementChild;

    if (!node || !content) {
      return undefined;
    }

    const touched = () => {
      touchedAt.current = Date.now();
    };

    const wheeled = (event: WheelEvent) => {
      if (event.deltaY < 0) {
        touched();
      }
    };

    const pressed = (event: KeyboardEvent) => {
      if (CHAT_PIN_UP_KEYS.has(event.key)) {
        touched();
      }
    };

    const grabbed = (event: PointerEvent) => {
      grabbing.current = event.clientX >= node.getBoundingClientRect().left + node.clientWidth;
    };

    const dropped = () => {
      grabbing.current = false;
    };

    const follow = new ResizeObserver(() => {
      if (pinned.current) {
        node.scrollTo({ top: node.scrollHeight, behavior: 'auto' });
      }
    });

    follow.observe(content);
    node.addEventListener('wheel', wheeled, { passive: true });
    node.addEventListener('touchmove', touched, { passive: true });
    node.addEventListener('pointerdown', grabbed);
    node.addEventListener('keydown', pressed);
    window.addEventListener('pointerup', dropped);

    return () => {
      follow.disconnect();
      node.removeEventListener('wheel', wheeled);
      node.removeEventListener('touchmove', touched);
      node.removeEventListener('pointerdown', grabbed);
      node.removeEventListener('keydown', pressed);
      window.removeEventListener('pointerup', dropped);
    };
  }, []);

  return { thread, isPinned, toLatest, release, onScroll };
}
