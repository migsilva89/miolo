import { useEffect, useRef, useState } from 'react';
import { frameLoop } from '../../services/frame/frame.utils';
import { rpc } from '../../services/rpc/rpc.client';
import { HomePeek } from './home-peek';
import styles from './home-peek.module.css';
import type { InstancePeek, InstancePlace, InstanceSummary } from '@miolo/contracts';
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react';

const HOME_PEEKS_BELOW = 62;

interface HomePeeksProps {
  shown: InstanceSummary[];
  slots: RefObject<Map<string, HTMLDivElement>>;
  paused: boolean;
  placeOf: (instance: InstanceSummary) => InstancePlace;
  restOf: (instance: InstanceSummary) => InstancePlace;
  onClose: (instanceId: string) => void;
  onOpen: (instanceId: string) => void;
  onPlaced: () => Promise<void>;
}

export function HomePeeks({ shown, slots, paused, placeOf, restOf, onClose, onOpen, onPlaced }: HomePeeksProps) {
  const [moving, setMoving] = useState<Partial<Record<string, InstancePeek>>>({});
  const panels = useRef(new Map<string, HTMLElement>());
  const paths = useRef(new Map<string, SVGPathElement>());
  const shownIds = shown.map((instance) => instance.id);
  const ids = useRef(shownIds);

  useEffect(() => {
    ids.current = shownIds;
  });

  useEffect(() => {
    if (paused) {
      return;
    }

    const homePeeksDraw = () => {
      ids.current.forEach((instanceId) => {
        const path = paths.current.get(instanceId);
        const slot = slots.current.get(instanceId);
        const from = slot?.querySelector('[data-peek-arrow]') ?? slot;
        const to = panels.current.get(instanceId);

        if (!path || !from || !to) {
          return;
        }

        const a = from.getBoundingClientRect();
        const b = to.getBoundingClientRect();
        const start = { x: a.left + a.width / 2, y: a.bottom };
        const isBelow = b.top >= start.y;
        const end = { x: b.left + b.width / 2, y: isBelow ? b.top : b.bottom };
        const bend = (end.y - start.y) * 0.5;

        path.setAttribute('d', `M${start.x},${start.y} C${start.x},${start.y + bend} ${end.x},${end.y - bend} ${end.x},${end.y}`);
      });

    };

    return frameLoop(homePeeksDraw);
  }, [paused, slots]);

  const spotOf = (instance: InstanceSummary): InstancePeek => moving[instance.id] ?? instance.peek ?? {
    dx: 0,
    dy: HOME_PEEKS_BELOW,
    isPinned: false,
  };

  const save = async (instanceId: string, peek: InstancePeek) => {
    await rpc.instances.peek({ instanceId, peek });
    await onPlaced();
    setMoving(({ [instanceId]: _done, ...rest }) => rest);
  };

  const grab = (instance: InstanceSummary) => (event: ReactPointerEvent<HTMLElement>) => {
    if (event.button !== 0) {
      return;
    }

    event.preventDefault();

    const from = spotOf(instance);
    const start = { x: event.clientX, y: event.clientY };
    let last = from;

    const homePeeksMove = (move: PointerEvent) => {
      last = {
        dx: Math.round(from.dx + move.clientX - start.x),
        dy: Math.round(from.dy + move.clientY - start.y),
        isPinned: from.isPinned,
      };
      setMoving((current) => ({ ...current, [instance.id]: last }));
    };

    const homePeeksDrop = () => {
      removeEventListener('pointermove', homePeeksMove);
      removeEventListener('pointerup', homePeeksDrop);

      if (last !== from) {
        void save(instance.id, last);
      }
    };

    addEventListener('pointermove', homePeeksMove);
    addEventListener('pointerup', homePeeksDrop);
  };

  return (
    <>
      <svg aria-hidden="true" className={styles.wires}>
        {shown.map((instance) => (
          <path
            key={instance.id}
            ref={(node) => {
              if (node) {
                paths.current.set(instance.id, node);
              } else {
                paths.current.delete(instance.id);
              }
            }}
          />
        ))}
      </svg>
      <div className={styles.layer}>
        {shown.map((instance) => {
          const spot = spotOf(instance);

          return (
            <HomePeek
              card={spot.isPinned ? restOf(instance) : placeOf(instance)}
              instance={instance}
              key={instance.id}
              spot={spot}
              onClose={() => onClose(instance.id)}
              onGrab={grab(instance)}
              onNode={(node) => {
                if (node) {
                  panels.current.set(instance.id, node);
                } else {
                  panels.current.delete(instance.id);
                }
              }}
              onOpen={() => onOpen(instance.id)}
              onPin={() => void save(instance.id, spot.isPinned ? { dx: 0, dy: HOME_PEEKS_BELOW, isPinned: false } : { ...spot, isPinned: true })}
            />
          );
        })}
      </div>
    </>
  );
}
