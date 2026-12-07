import { useEffect, useRef, useState } from 'react';

const WORD_REVEAL_TICK_MS = 34;

const WORD_REVEAL_STEP = 3;

export function useWordReveal(text: string | null) {
  const [revealed, setRevealed] = useState('');
  const shown = useRef('');

  useEffect(() => {
    const target = text ?? '';

    if (!target.startsWith(shown.current)) {
      shown.current = '';
    }

    let frame = 0;
    let last = 0;

    const wordRevealTick = (now: number) => {
      if (now - last >= WORD_REVEAL_TICK_MS) {
        last = now;

        const rest = target.slice(shown.current.length);

        if (rest.length === 0) {
          setRevealed(shown.current);

          return;
        }

        const words = rest.match(/\S+\s*|\s+/gu) ?? [rest];

        shown.current += words.slice(0, Math.max(WORD_REVEAL_STEP, Math.ceil(words.length / 12))).join('');
        setRevealed(shown.current);
      }

      frame = requestAnimationFrame(wordRevealTick);
    };

    frame = requestAnimationFrame(wordRevealTick);

    return () => cancelAnimationFrame(frame);
  }, [text]);

  const visible = text?.startsWith(revealed) ? revealed : '';

  return { revealed: visible, isCaughtUp: text !== null && visible === text };
}
