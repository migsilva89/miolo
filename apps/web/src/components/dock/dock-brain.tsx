import { useRef } from 'react';
import { useBrain } from '../../hooks/use-brain';
import { BrainScene } from '../brain/hub/BrainScene';
import { DOCK_BRAIN_LIGHT } from './dock.constants';
import styles from './dock.module.css';
import type { InstanceSummary } from '@miolo/contracts';
import type { MouseEvent } from 'react';

interface DockBrainProps {
  instances: InstanceSummary[];
  isOpen: boolean;
  onOpen: () => void;
  onMenu: (event: MouseEvent) => void;
}

export function DockBrain({ instances, isOpen, onOpen, onMenu }: DockBrainProps) {
  const brain = useBrain(instances);
  const anchor = useRef<HTMLDivElement>(null);
  const busy = instances.flatMap((instance) => instance.bots.filter((bot) => bot.busy).map((bot) => `bot:${instance.id}/${bot.id}`));

  return (
    <button
      aria-label="Open Miolo"
      className={styles.brain}
      type="button"
      onClick={onOpen}
      onContextMenu={onMenu}
    >
      {brain ? (
        <span className={styles.scene}>
          <BrainScene
            anchor={anchor}
            glow={busy}
            links={brain.graph.links}
            look={{ brightness: brain.graph.look.brightness * DOCK_BRAIN_LIGHT.brightness, glow: brain.graph.look.glow * DOCK_BRAIN_LIGHT.glow }}
            notes={brain.notes}
            paused={!isOpen}
            selectedId={null}
            onHover={() => undefined}
            onSelect={() => undefined}
          />
        </span>
      ) : null}
      <span
        className={styles.anchor}
        ref={anchor}
      />
    </button>
  );
}
