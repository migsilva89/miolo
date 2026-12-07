import { ArrowUpRight } from 'lucide-react';
import { SpaceBoard } from './space-board';
import styles from './space-spaces.module.css';
import type { InstanceSummary } from '@miolo/contracts';
import type { ViewAskOptions } from '@miolo/module-kit';

interface SpaceSpacesProps {
  space: InstanceSummary;
  onOpen: (instanceId: string) => void;
  onAsk: (text: string, options?: ViewAskOptions) => void;
  onLink: (url: string) => void;
}

export function SpaceSpaces({ space, onOpen, onAsk, onLink }: SpaceSpacesProps) {
  return (
    <div className={styles.root}>
      <div className={styles.head}>
        <h3 className={styles.name}>{space.label}</h3>
        <span className={styles.reason}>{space.state.reason}</span>
        <button
          className={styles.open}
          type="button"
          onClick={() => onOpen(space.id)}
        >Open space <ArrowUpRight size={12} /></button>
      </div>
      <SpaceBoard
        instance={space}
        key={space.id}
        onAsk={onAsk}
        onLink={onLink}
      />
    </div>
  );
}
