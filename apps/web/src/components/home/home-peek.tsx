import { Tooltip } from '@miolo/ui';
import { ArrowUpRight, Pin, X } from 'lucide-react';
import { useCardData } from '../../hooks/use-card-data';
import { useModuleViews } from '../../hooks/use-module-views';
import { useSettings } from '../../hooks/use-settings';
import { ModuleBoundary } from '../module/module-boundary';
import { ModuleStyle } from '../module/module-style';
import styles from './home-peek.module.css';
import type { InstancePeek, InstancePlace, InstanceSummary } from '@miolo/contracts';
import type { PointerEvent as ReactPointerEvent } from 'react';

interface HomePeekProps {
  instance: InstanceSummary;
  spot: InstancePeek;
  card: InstancePlace;
  onGrab: (event: ReactPointerEvent<HTMLElement>) => void;
  onPin: () => void;
  onClose: () => void;
  onOpen: () => void;
  onNode: (node: HTMLElement | null) => void;
}

export function HomePeek({ instance, spot, card, onGrab, onPin, onClose, onOpen, onNode }: HomePeekProps) {
  const { settings } = useSettings(instance.id);
  const { data } = useCardData(instance.id, instance.state.reason, instance.dataAt);
  const Peek = useModuleViews()?.[instance.module]?.peek;

  if (!Peek) {
    return null;
  }

  return (
    <section
      aria-label={`${instance.label}, at a glance`}
      className={styles.peek}
      ref={onNode}
      style={{ left: `calc(${card.x * 100}% + ${spot.dx}px)`, top: `calc(${card.y * 100}% + ${spot.dy}px)` }}
    >
      <div className={styles.head} onPointerDown={onGrab}>
        <span className={styles.title}>{instance.label}</span>
        <Tooltip content={spot.isPinned ? 'Unpin: follow the card again and close with the app' : 'Pin: stay here when the card moves, and open again with the app'}>
          <button
            aria-label={spot.isPinned ? 'Unpin' : 'Pin'}
            aria-pressed={spot.isPinned}
            className={styles.tool}
            type="button"
            onClick={onPin}
            onPointerDown={(event) => event.stopPropagation()}
          ><Pin size={13} /></button>
        </Tooltip>
        <Tooltip content="Open the space">
          <button
            aria-label="Open the space"
            className={styles.tool}
            type="button"
            onClick={onOpen}
            onPointerDown={(event) => event.stopPropagation()}
          ><ArrowUpRight size={14} /></button>
        </Tooltip>
        <button
          aria-label="Close"
          className={styles.tool}
          type="button"
          onClick={onClose}
          onPointerDown={(event) => event.stopPropagation()}
        ><X size={14} /></button>
      </div>
      <div className={styles.body}>
        <ModuleBoundary module={instance.module}>
          <ModuleStyle>
            <Peek
              changedAt={instance.changedAt}
              data={data}
              instanceId={instance.id}
              label={instance.label}
              settings={settings?.values ?? {}}
              state={instance.state}
              onOpen={onOpen}
            />
          </ModuleStyle>
        </ModuleBoundary>
      </div>
    </section>
  );
}
