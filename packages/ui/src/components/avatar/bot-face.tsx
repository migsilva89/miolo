import { createElement, Fragment, useEffect, useId, useRef, useSyncExternalStore } from 'react';
import { DEFAULT_EXPRESSION, EXPRESSION_BY_ID } from './blobs/expressions';
import { AvatarPlayer, avatarStill, avatarSvg } from './blobs/player';
import { BODY_BY_ID, COLOR_BY_ID, COLORS } from './blobs/skins';
import { HALF_VIEWBOX } from './blobs/viewbox';
import styles from './bot-face.module.css';
import type { BotFaceMood } from '../../types/bot-face.types';
import type { AvatarSvgNode } from './blobs/player';
import type { BodyId, ColorId } from './blobs/skins';
import type { StateId } from './blobs/states';
import type { ReactElement } from 'react';

const BOT_FACE_REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

const BOT_FACE_STATES = { resting: 'idle', thinking: 'thinking', asleep: 'sleep', asking: 'notify' } as const satisfies Record<BotFaceMood, StateId>;

export interface BotFaceProps {
  body: BodyId;
  color: ColorId;
  mood: BotFaceMood;
  size?: number;
  label?: string;
}

export function BotFace({ body, color, mood, size = 24, label }: BotFaceProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const uid = `face-${useId().replaceAll(/[^\w-]/gu, '')}`;

  const botFaceElement = (node: AvatarSvgNode): ReactElement => createElement(
    node.tag,
    Object.fromEntries(Object.entries(node.attrs).map(([name, value]) => [name.replaceAll(/-([a-z])/gu, (_, letter: string) => letter.toUpperCase()), value])),
    ...node.children.map(botFaceElement),
  );

  const reducedMotion = useSyncExternalStore(
    (onChange) => {
      const query = matchMedia(BOT_FACE_REDUCED_MOTION);

      query.addEventListener('change', onChange);

      return () => query.removeEventListener('change', onChange);
    },
    () => matchMedia(BOT_FACE_REDUCED_MOTION).matches,
    () => false,
  );

  const state = BOT_FACE_STATES[mood];
  const moving = mood === 'thinking' && !reducedMotion;
  const radii = BODY_BY_ID.get(body)?.radii ?? null;
  const expression = EXPRESSION_BY_ID.get(DEFAULT_EXPRESSION) ?? null;
  const ink = (COLOR_BY_ID.get(color) ?? COLORS[0]).hex;

  const still = avatarSvg(avatarStill({
    state,
    radii,
    expression,
  }), ink, uid);

  useEffect(() => {
    const svg = svgRef.current;

    if (!moving || !svg) {
      return undefined;
    }

    const player = new AvatarPlayer(svg, uid);

    player.update({
      state,
      radii,
      expression,
      ink,
      fps: 0,
    });

    return () => player.destroy();
  }, [moving, uid, state, radii, expression, ink]);

  return (
    <svg
      aria-hidden={label ? undefined : true}
      aria-label={label}
      className={styles.face}
      data-mood={mood}
      height={size}
      key={moving ? 'moving' : 'still'}
      ref={svgRef}
      role={label ? 'img' : undefined}
      viewBox={`${-HALF_VIEWBOX} ${-HALF_VIEWBOX} ${HALF_VIEWBOX * 2} ${HALF_VIEWBOX * 2}`}
      width={size}
    >
      {createElement(Fragment, null, ...still.map(botFaceElement))}
    </svg>
  );
}
