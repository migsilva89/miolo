import { BOT_NO_SPACE } from '@miolo/contracts';
import { GlassCard } from '@miolo/ui';
import { ChevronDown } from 'lucide-react';
import { useRef, useState, useSyncExternalStore } from 'react';
import { useBotTalks } from '../../hooks/use-bot-talks';
import { useHomeInside } from '../../hooks/use-home-inside';
import { useModuleViews } from '../../hooks/use-module-views';
import { bubbleClear, bubbleOf, bubbleSnapshot, bubbleWatch } from '../../services/bubble/bubble.utils';
import { rpc } from '../../services/rpc/rpc.client';
import { ModuleBoundary } from '../module/module-boundary';
import { HomeFaces } from './home-faces';
import { HomeLinks } from './home-links';
import { HomeLoose } from './home-loose';
import styles from './home-orbit.module.css';
import peekStyles from './home-peek.module.css';
import { HomePeeks } from './home-peeks';
import { HomeTalks } from './home-talks';
import { HomeWires } from './home-wires';
import { homeClampPlace, homeLayout, homeRingPlace, homeSlotStyle } from './home.utils';
import type { BrainLit, BrainSpace } from '../../types/brain.types';
import type { ScreenPoint } from '../brain/hub/BrainScene';
import type { BotSummary, InstancePlace, InstanceSummary } from '@miolo/contracts';
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react';

const HOME_DRAG_THRESHOLD = 5;

interface HomeOrbitProps {
  instances: InstanceSummary[];
  paused: boolean;
  pins: RefObject<Map<string, ScreenPoint>>;
  spaces: Partial<Record<string, BrainSpace>>;
  lit: BrainLit | null;
  onLight: (lit: BrainLit | null) => void;
  onOpen: (instanceId: string, botId?: string, anchor?: HTMLElement) => void;
  onPlaced: () => Promise<void>;
}

export function HomeOrbit({ instances, paused, pins, spaces, lit, onLight, onOpen, onPlaced }: HomeOrbitProps) {
  const views = useModuleViews();
  const slots = useRef(new Map<string, HTMLDivElement>());
  const faces = useRef(new Map<string, HTMLButtonElement>());
  const [moving, setMoving] = useState<Partial<Record<string, InstancePlace>>>({});
  const [pointed, setPointed] = useState<string | null>(null);
  const [opened, setOpened] = useState<Partial<Record<string, boolean>>>({});

  useHomeInside(slots);

  useSyncExternalStore(bubbleWatch, bubbleSnapshot);

  const talks = useBotTalks();

  const showBotChat = (instanceId: string, botId?: string, anchor?: HTMLElement) => {
    if (botId) {
      bubbleClear(`${instanceId}/${botId}`);
    }

    onOpen(instanceId, botId, anchor);
  };

  const dragged = useRef(false);

  const cards = instances.filter((instance) => instance.id !== BOT_NO_SPACE);
  const loose = instances.find((instance) => instance.id === BOT_NO_SPACE)?.bots ?? [];
  const { slot, count } = homeLayout(cards, loose);
  const pointedSpaces = new Set(loose.find((bot) => `${BOT_NO_SPACE}/${bot.id}` === pointed)?.spaces ?? []);

  const looseOf = (bot: BotSummary) => {
    const key = `${BOT_NO_SPACE}/${bot.id}`;

    return homeClampPlace(moving[key] ?? bot.place ?? homeRingPlace(slot.get(key) ?? 0, count));
  };

  const restOf = (instance: InstanceSummary) => homeClampPlace(instance.place ?? homeRingPlace(slot.get(instance.id) ?? 0, count));

  const placeOf = (instance: InstanceSummary) => moving[instance.id] ?? restOf(instance);

  const placeSave = async (instance: InstanceSummary, from: InstancePlace, next: InstancePlace) => {
    await rpc.instances.place({ instanceId: instance.id, place: next });

    if (instance.peek?.isPinned) {
      await rpc.instances.peek({
        instanceId: instance.id,
        peek: {
          ...instance.peek,
          dx: Math.round(instance.peek.dx - (next.x - from.x) * innerWidth),
          dy: Math.round(instance.peek.dy - (next.y - from.y) * innerHeight),
        },
      });
    }
  };

  const hasPeek = (instance: InstanceSummary) => instance.enabled && instance.isPeekOn && views?.[instance.module]?.peek !== undefined;
  const isPeekOpen = (instance: InstanceSummary) => hasPeek(instance) && (opened[instance.id] ?? instance.peek?.isPinned === true);
  const peeking = cards.filter(isPeekOpen);

  const drag = (key: string, from: InstancePlace, save: (place: InstancePlace) => Promise<void>) => (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) {
      return;
    }

    const start = { x: event.clientX, y: event.clientY };
    let last = from;

    dragged.current = false;

    const homeOrbitMove = (move: PointerEvent) => {
      const dx = move.clientX - start.x;
      const dy = move.clientY - start.y;

      if (!dragged.current && Math.hypot(dx, dy) < HOME_DRAG_THRESHOLD) {
        return;
      }

      dragged.current = true;
      last = homeClampPlace({ x: from.x + dx / innerWidth, y: from.y + dy / innerHeight });
      setMoving((current) => ({ ...current, [key]: last }));
    };

    const homeOrbitDrop = () => {
      removeEventListener('pointermove', homeOrbitMove);
      removeEventListener('pointerup', homeOrbitDrop);
      removeEventListener('pointercancel', homeOrbitDrop);

      if (!dragged.current) {
        return;
      }

      setTimeout(() => {
        dragged.current = false;
      });

      void save(last)
        .then(onPlaced)
        .finally(() => setMoving(({ [key]: _done, ...rest }) => rest));
    };

    addEventListener('pointermove', homeOrbitMove);
    addEventListener('pointerup', homeOrbitDrop);
    addEventListener('pointercancel', homeOrbitDrop);
  };

  return (
    <>
      <HomeWires
        faces={faces}
        instances={instances}
        lit={lit}
        paused={paused}
        pins={pins}
        slots={slots}
        spaces={spaces}
      />
      <HomeLinks
        faces={faces}
        instances={instances}
        paused={paused}
        pointed={pointed}
        slots={slots}
      />
      <HomeTalks
        faces={faces}
        instances={instances}
        paused={paused}
        slots={slots}
        talks={talks}
        onOpen={(instanceId, botId) => showBotChat(instanceId, botId)}
      />
      <HomePeeks
        paused={paused}
        placeOf={placeOf}
        restOf={restOf}
        shown={peeking}
        slots={slots}
        onClose={(instanceId) => setOpened((current) => ({ ...current, [instanceId]: false }))}
        onOpen={(instanceId) => onOpen(instanceId)}
        onPlaced={onPlaced}
      />
      <nav
        aria-label="Cards"
        className={styles.orbit}
        data-paused={paused || undefined}
      >
        {cards.map((instance) => {
          const place = placeOf(instance);
          const Card = views?.[instance.module]?.card;

          return (
            <div
              data-slot
              className={styles.slot}
              data-lit={pointedSpaces.has(instance.id) || undefined}
              data-off={!instance.enabled || undefined}
              key={instance.id}
              ref={(node) => {
                if (node) {
                  slots.current.set(instance.id, node);
                } else {
                  slots.current.delete(instance.id);
                }
              }}
              style={homeSlotStyle(instance, place)}
              onClickCapture={(event) => {
                if (!dragged.current) {
                  return;
                }

                event.preventDefault();
                event.stopPropagation();
                dragged.current = false;
              }}
              onPointerDown={drag(instance.id, place, async (next) => placeSave(instance, place, next))}
              onPointerEnter={() => onLight({ instanceId: instance.id, pointId: null })}
              onPointerLeave={() => onLight(null)}
            >
              <HomeFaces
                bubbleOf={bubbleOf}
                faces={faces}
                instance={instance}
                onOpen={showBotChat}
              />
              {Card ? (
                <ModuleBoundary module={instance.module}>
                  <Card
                    instanceId={instance.id}
                    label={instance.label}
                    state={instance.state}
                    onOpen={() => onOpen(instance.id)}
                  />
                </ModuleBoundary>
              ) : null}
              {!Card && views ? (
                <GlassCard
                  icon="🧩"
                  level={instance.state.level}
                  reason={instance.state.reason}
                  title={instance.label}
                  onOpen={() => onOpen(instance.id)}
                />
              ) : null}
              {hasPeek(instance) ? (
                <button
                  data-peek-arrow
                  aria-expanded={isPeekOpen(instance)}
                  aria-label={isPeekOpen(instance) ? `Close ${instance.label}'s mini Board` : `Open ${instance.label}'s mini Board`}
                  className={peekStyles.arrow}
                  type="button"
                  onClick={() => setOpened((current) => ({ ...current, [instance.id]: !isPeekOpen(instance) }))}
                  onPointerDown={(event) => event.stopPropagation()}
                ><ChevronDown size={12} /></button>
              ) : null}
            </div>
          );
        })}
        {loose.map((bot) => {
          const key = `${BOT_NO_SPACE}/${bot.id}`;
          const place = looseOf(bot);

          return (
            <div
              className={styles.slot}
              key={key}
              ref={(node) => {
                if (node) {
                  slots.current.set(key, node);
                } else {
                  slots.current.delete(key);
                }
              }}
              style={{ left: `${place.x * 100}%`, top: `${place.y * 100}%` }}
              onClickCapture={(event) => {
                if (!dragged.current) {
                  return;
                }

                event.preventDefault();
                event.stopPropagation();
                dragged.current = false;
              }}
              onPointerDown={drag(key, place, async (next) => rpc.bots.place({
                instanceId: BOT_NO_SPACE,
                botId: bot.id,
                place: next,
              }))}
              onPointerEnter={() => {
                setPointed(key);
                onLight({
                  instanceId: BOT_NO_SPACE,
                  pointId: null,
                  botId: bot.id,
                });
              }}
              onPointerLeave={() => {
                setPointed(null);
                onLight(null);
              }}
            >
              <HomeLoose
                bot={bot}
                bubble={bubbleOf(BOT_NO_SPACE, bot)}
                onOpen={(anchor) => showBotChat(BOT_NO_SPACE, bot.id, bot.asking ? anchor : undefined)}
              />
            </div>
          );
        })}
      </nav>
    </>
  );
}
