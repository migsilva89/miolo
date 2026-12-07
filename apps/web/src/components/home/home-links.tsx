import { useEffect, useRef } from 'react';
import { frameLoop } from '../../services/frame/frame.utils';
import styles from './home-orbit.module.css';
import type { InstanceSummary } from '@miolo/contracts';
import type { RefObject } from 'react';

interface HomeLinksProps {
  instances: InstanceSummary[];
  slots: RefObject<Map<string, HTMLDivElement>>;
  faces: RefObject<Map<string, HTMLButtonElement>>;
  pointed: string | null;
  paused: boolean;
}

export function HomeLinks({ instances, slots, faces, pointed, paused }: HomeLinksProps) {
  const paths = useRef(new Map<string, SVGPathElement>());

  const links = instances.flatMap((instance) => instance.bots.filter((bot) => bot.on).flatMap((bot) => bot.spaces
    .filter((spaceId) => instances.some((other) => other.id === spaceId))
    .map((spaceId) => ({
      key: `${instance.id}/${bot.id}>${spaceId}`,
      from: `${instance.id}/${bot.id}`,
      to: spaceId,
    }))));

  const live = useRef(links);

  useEffect(() => {
    live.current = links;
  });

  useEffect(() => {
    if (paused) {
      return;
    }

    const homeLinksDraw = () => {
      live.current.forEach(({ key, from, to }) => {
        const path = paths.current.get(key);
        const holder = slots.current.get(from) ?? faces.current.get(from);
        const source = holder?.querySelector('[data-ring]') ?? holder;
        const target = slots.current.get(to);

        if (!path || !source || !target) {
          return;
        }

        const a = source.getBoundingClientRect();
        const b = target.getBoundingClientRect();
        const middle = { x: a.left + a.width / 2, y: a.top + a.height / 2 };
        const centre = { x: b.left + b.width / 2, y: b.top + b.height / 2 };
        const away = Math.hypot(centre.x - middle.x, centre.y - middle.y) || 1;
        const start = { x: middle.x + ((centre.x - middle.x) / away) * (a.width / 2), y: middle.y + ((centre.y - middle.y) / away) * (a.height / 2) };
        const dx = start.x - centre.x;
        const dy = start.y - centre.y;
        const edge = Math.min(Math.abs(b.width / 2 / (dx || 1e-6)), Math.abs(b.height / 2 / (dy || 1e-6)), 1);
        const end = { x: centre.x + dx * edge * 1.08, y: centre.y + dy * edge * 1.08 };
        const bend = (end.x - start.x) * 0.4;

        path.setAttribute('d', `M${start.x},${start.y} C${start.x + bend},${start.y} ${end.x - bend},${end.y} ${end.x},${end.y}`);
      });

    };

    return frameLoop(homeLinksDraw);
  }, [paused, slots, faces]);

  return (
    <svg aria-hidden="true" className={styles.links}>
      {links.map(({ key, from }) => (
        <path
          data-active={from === pointed || undefined}
          key={key}
          ref={(node) => {
            if (node) {
              paths.current.set(key, node);
            } else {
              paths.current.delete(key);
            }
          }}
        />
      ))}
    </svg>
  );
}
