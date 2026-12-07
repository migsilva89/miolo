import { useEffect, useRef } from 'react';
import { frameLoop } from '../../services/frame/frame.utils';
import styles from './home-orbit.module.css';
import { HOME_CENTRE_RADIUS, HOME_WIRE_INSET, homeWireSpeed } from './home.utils';
import type { BrainLit, BrainSpace } from '../../types/brain.types';
import type { ScreenPoint } from '../brain/hub/BrainScene';
import type { InstanceSummary } from '@miolo/contracts';
import type { RefObject } from 'react';

interface HomeWiresProps {
  instances: InstanceSummary[];
  spaces: Partial<Record<string, BrainSpace>>;
  slots: RefObject<Map<string, HTMLDivElement>>;
  faces: RefObject<Map<string, HTMLButtonElement>>;
  pins: RefObject<Map<string, ScreenPoint>>;
  lit: BrainLit | null;
  paused: boolean;
}

export function HomeWires({ instances, spaces, slots, faces, pins, lit, paused }: HomeWiresProps) {
  const wires = useRef(new Map<string, SVGGElement>());

  const strands = instances.flatMap((instance) => {
    const space = spaces[instance.id];
    const colour = space?.colour ?? '#f2c28b';
    const own = space?.strands ?? [{ pointId: `card:${instance.id}`, botId: null, colour }];
    const passing = lit?.instanceId === instance.id && lit.pointId !== null && !own.some((strand) => strand.pointId === lit.pointId);
    const extra = passing && lit.pointId !== null ? [{ pointId: lit.pointId, botId: null, colour }] : [];

    return [...own, ...extra].map((strand) => ({ ...strand, key: `${instance.id}|${strand.pointId}`, instance }));
  });

  const live = useRef({ strands, lit });

  useEffect(() => {
    live.current = { strands, lit };
  });

  useEffect(() => {
    if (paused) {
      return;
    }

    const homeWiresDraw = () => {
      const now = performance.now();
      const centre = { x: innerWidth / 2, y: innerHeight / 2 };

      live.current.strands.forEach(({ key, instance, pointId, botId }, index) => {
        const group = wires.current.get(key);
        const bot = botId === null ? undefined : faces.current.get(`${instance.id}/${botId}`) ?? slots.current.get(`${instance.id}/${botId}`);
        const slot = bot?.querySelector('[data-ring]') ?? bot ?? slots.current.get(instance.id);
        const [wire, pulse] = group ? [group.querySelector('path'), group.querySelector('circle')] : [null, null];
        const gradient = group?.querySelector('linearGradient');

        if (!slot || !wire || !pulse || !gradient) {
          return;
        }

        if (!pins.current.has(pointId)) {
          pins.current.set(pointId, {
            x: 0,
            y: 0,
            visible: false,
          });
        }

        const pin = pins.current.get(pointId);
        const target = pin?.visible ? pin : centre;
        const box = slot.getBoundingClientRect();
        const from = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
        const dx = target.x - from.x;
        const dy = target.y - from.y;
        const length = Math.hypot(dx, dy) || 1;
        const edge = Math.min(Math.abs(box.width / 2 / (dx || 1e-6)), Math.abs(box.height / 2 / (dy || 1e-6)), 1) * HOME_WIRE_INSET;
        const start = { x: from.x + dx * edge, y: from.y + dy * edge };
        const end = pin?.visible ? target : { x: centre.x - (dx / length) * HOME_CENTRE_RADIUS, y: centre.y - (dy / length) * HOME_CENTRE_RADIUS };
        const sway = Math.sin(now / 1600 + index * 1.7) * 14;
        const bend = (end.x - start.x) * 0.45;
        const lighted = live.current.lit;
        const isActive = lighted?.instanceId === instance.id && (lighted.botId === undefined || lighted.botId === botId);

        wire.setAttribute('d', `M${start.x},${start.y} C${start.x + bend},${start.y + sway} ${end.x - bend},${end.y - sway} ${end.x},${end.y}`);
        gradient.setAttribute('x1', String(start.x));
        gradient.setAttribute('y1', String(start.y));
        gradient.setAttribute('x2', String(end.x));
        gradient.setAttribute('y2', String(end.y));

        const step = (now / 1000 * homeWireSpeed(instance.state.level, isActive) + index * 0.37) % 1;
        const point = wire.getPointAtLength(step * wire.getTotalLength());

        pulse.setAttribute('cx', String(point.x));
        pulse.setAttribute('cy', String(point.y));
        pulse.style.opacity = String(Math.sin(Math.PI * step) * (isActive ? 1 : 0.6));
        group?.toggleAttribute('data-active', isActive);
        group?.toggleAttribute('data-hot', live.current.lit?.pointId === pointId);
      });

    };

    return frameLoop(homeWiresDraw);
  }, [paused, slots, faces, pins]);

  return (
    <svg aria-hidden="true" className={styles.wires}>
      {strands.map(({ key, colour }, index) => (
        <g
          key={key}
          ref={(node) => {
            if (node) {
              wires.current.set(key, node);
            } else {
              wires.current.delete(key);
            }
          }}
        >
          <defs>
            <linearGradient
              gradientUnits="userSpaceOnUse"
              id={`home-wire-${index}`}
            >
              <stop
                offset="0"
                stopColor="#fff6ea"
                stopOpacity=".3"
              />
              <stop
                offset=".55"
                stopColor="#fff0dc"
                stopOpacity=".85"
              />
              <stop offset="1" stopColor={colour} />
            </linearGradient>
          </defs>
          <path stroke={`url(#home-wire-${index})`} />
          <circle className={styles.pulse} r="2" />
        </g>
      ))}
    </svg>
  );
}
