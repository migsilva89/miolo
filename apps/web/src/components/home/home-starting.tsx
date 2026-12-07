import { useEffect, useState } from 'react';
import styles from './home-starting.module.css';

const HOME_STARTING_ORBIT = ['amber', 'rose', 'mint', 'sky', 'lilac'] as const;

const HOME_STARTING_MIN_MS = 2_400;

const HOME_STARTING_FADE_MS = 500;

interface HomeStartingProps {
  isReady: boolean;
}

export function HomeStarting({ isReady }: HomeStartingProps) {
  const [isLongEnough, setIsLongEnough] = useState(false);
  const [isGone, setIsGone] = useState(false);
  const isLeaving = isReady && isLongEnough;

  useEffect(() => {
    const timer = setTimeout(() => setIsLongEnough(true), HOME_STARTING_MIN_MS);

    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!isLeaving) {
      return undefined;
    }

    const timer = setTimeout(() => setIsGone(true), HOME_STARTING_FADE_MS);

    return () => clearTimeout(timer);
  }, [isLeaving]);

  if (isGone) {
    return null;
  }

  return (
    <output
      aria-label="Loading Miolo"
      className={styles.starting}
      data-leaving={isLeaving || undefined}
    >
      <span className={styles.orb}>
        <i className={styles.core} />
        <span className={styles.ring}>
          {HOME_STARTING_ORBIT.map((area) => (
            <i
              data-area={area}
              key={area}
            />
          ))}
        </span>
      </span>
    </output>
  );
}
