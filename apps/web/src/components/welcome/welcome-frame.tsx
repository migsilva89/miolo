import { Button } from '@miolo/ui';
import { ArrowLeft } from 'lucide-react';
import styles from './welcome-frame.module.css';
import { WELCOME_STEPS } from './welcome.constants';
import type { ReactNode } from 'react';

interface WelcomeFrameProps {
  index: number;
  title: string;
  text: string;
  actions: ReactNode;
  picture?: ReactNode;
  children?: ReactNode;
  onBack: (() => void) | null;
}

export function WelcomeFrame({ index, title, text, actions, picture, children, onBack }: WelcomeFrameProps) {
  return (
    <div className={styles.page}>
      <div className={styles.top}>
        {onBack ? (
          <Button
            className={styles.back}
            size="sm"
            variant="ghost"
            onClick={onBack}
          ><ArrowLeft size={14} /> Back</Button>
        ) : null}
        <div aria-hidden="true" className={styles.dots}>
          {WELCOME_STEPS.map((name, position) => (
            <i
              data-on={position <= index || undefined}
              key={name}
            />
          ))}
        </div>
      </div>
      <div className={styles.center}>
        {picture}
        <h1 className={styles.title}>{title}</h1>
        <p className={styles.text}>{text}</p>
        {children ? <div className={styles.content}>{children}</div> : null}
        <div className={styles.actions}>{actions}</div>
      </div>
    </div>
  );
}
