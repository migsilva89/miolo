import { Button } from '@miolo/ui';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import styles from './space-board.module.css';

const SPACE_BOARD_ASK_EDGE = 8;

interface SpaceBoardAskProps {
  question: string;
  x: number;
  y: number;
  onAnswer: (isAllowed: boolean) => void;
}

export function SpaceBoardAsk({ question, x, y, onAnswer }: SpaceBoardAskProps) {
  const box = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState({ left: x, top: y });

  useLayoutEffect(() => {
    const size = box.current?.getBoundingClientRect();

    if (!size) {
      return;
    }

    const below = y + 12;
    const top = below + size.height + SPACE_BOARD_ASK_EDGE > innerHeight ? y - size.height - 12 : below;

    setPlace({
      left: Math.min(Math.max(SPACE_BOARD_ASK_EDGE, x - size.width / 2), innerWidth - size.width - SPACE_BOARD_ASK_EDGE),
      top: Math.max(SPACE_BOARD_ASK_EDGE, top),
    });
  }, [x, y]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onAnswer(false);
      }
    };

    addEventListener('keydown', onKey);

    return () => removeEventListener('keydown', onKey);
  }, [onAnswer]);

  return (
    <div
      aria-label={question}
      className={styles.ask}
      ref={box}
      role="alertdialog"
      style={place}
    >
      <span className={styles.question}>{question}</span>
      <div className={styles.askButtons}>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => onAnswer(false)}
        >Cancel</Button>
        <Button size="sm" onClick={() => onAnswer(true)}>Allow</Button>
      </div>
    </div>
  );
}
