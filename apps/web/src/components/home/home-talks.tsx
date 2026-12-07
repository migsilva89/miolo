import { BotFace, COLOR_BY_ID } from '@miolo/ui';
import { useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { useBotConversationsPick } from '../../hooks/use-bot-conversations';
import { frameLoop } from '../../services/frame/frame.utils';
import { HomeTalkChat } from './home-talk-chat';
import styles from './home-talks.module.css';
import { HOME_TALK } from './home.constants';
import { homeTalkEase, homeTalkLeaveAt, homeTalkPath } from './home.utils';
import type { HomeTalkParts } from '../../types/home.types';
import type { BotSummary, BotTalk, InstanceSummary } from '@miolo/contracts';
import type { CSSProperties, RefObject } from 'react';

interface HomeTalksProps {
  talks: BotTalk[];
  instances: InstanceSummary[];
  faces: RefObject<Map<string, HTMLButtonElement>>;
  slots: RefObject<Map<string, HTMLDivElement>>;
  paused: boolean;
  onOpen: (instanceId: string, botId: string) => void;
}

export function HomeTalks({ talks, instances, faces, slots, paused, onOpen }: HomeTalksProps) {
  const reduced = useReducedMotion() ?? false;
  const conversationsPick = useBotConversationsPick();
  const parts = useRef(new Map<string, HomeTalkParts>());
  const [opened, setOpened] = useState<{ deliveryId: string; at: { x: number; y: number } } | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const bots = new Map(instances.flatMap((instance) => instance.bots.map((bot) => [`${instance.id}/${bot.id}`, bot] as const)));

  const shown = talks.filter((talk) => {
    const leaving = homeTalkLeaveAt(talk);

    return leaving === null || now - leaving < HOME_TALK.backMs;
  });

  const goneAt = Math.min(...shown.map((talk) => (homeTalkLeaveAt(talk) ?? Infinity) + HOME_TALK.backMs));

  useEffect(() => {
    if (!Number.isFinite(goneAt)) {
      return;
    }

    const timer = setTimeout(() => setNow(Date.now()), Math.max(0, goneAt - Date.now()));

    return () => clearTimeout(timer);
  }, [goneAt]);

  const live = useRef(shown);

  useEffect(() => {
    live.current = shown;
  });

  useEffect(() => {
    if (paused) {
      return;
    }

    const homeTalksDraw = () => {
      const at = Date.now();

      live.current.forEach((talk) => {
        const part = parts.current.get(talk.deliveryId);
        const fromKey = `${talk.from.instanceId}/${talk.from.botId}`;
        const toKey = `${talk.to.instanceId}/${talk.to.botId}`;
        const fromFace = faces.current.get(fromKey) ?? slots.current.get(fromKey);
        const toFace = faces.current.get(toKey) ?? slots.current.get(toKey);

        if (!part?.path || !part.from || !part.to || !fromFace || !toFace) {
          return;
        }

        const a = fromFace.getBoundingClientRect();
        const b = toFace.getBoundingClientRect();
        const start = { x: a.left + a.width / 2, y: a.top + a.height / 2 };
        const end = { x: b.left + b.width / 2, y: b.top + b.height / 2 };
        const sway = reduced ? 0 : (at - talk.startedAt) / 1000;

        part.path.setAttribute('d', homeTalkPath(start, end, sway));
        part.gradient?.setAttribute('x1', String(start.x));
        part.gradient?.setAttribute('y1', String(start.y));
        part.gradient?.setAttribute('x2', String(end.x));
        part.gradient?.setAttribute('y2', String(end.y));

        const length = part.path.getTotalLength();
        const out = reduced ? 1 : homeTalkEase(Math.min(1, (at - talk.startedAt) / HOME_TALK.walkMs));
        const leaving = homeTalkLeaveAt(talk);
        const back = leaving === null ? 1 : 1 - homeTalkEase(Math.min(1, Math.max(0, at - leaving) / HOME_TALK.backMs));
        const walk = Math.min(out, back);
        const reach = Math.max(0, length / 2 - HOME_TALK.gap) * walk;
        const bob = reduced || walk < 1 ? 0 : Math.sin(sway * 3) * 2;
        const p = part.path.getPointAtLength(reach);
        const q = part.path.getPointAtLength(length - reach);

        part.path.style.opacity = String(HOME_TALK.threadOpacity * walk);
        part.path.style.strokeDashoffset = reduced ? '0' : String(-(at / 60) % 9);
        part.from.style.left = `${p.x}px`;
        part.from.style.top = `${p.y + bob}px`;
        part.to.style.left = `${q.x}px`;
        part.to.style.top = `${q.y - bob}px`;
        part.from.style.opacity = String(walk > 0.02 ? 1 : 0);
        part.to.style.opacity = String(walk > 0.02 ? 1 : 0);
      });
    };

    return frameLoop(homeTalksDraw);
  }, [paused, faces, slots, reduced]);

  const part = (deliveryId: string): HomeTalkParts => {
    const found = parts.current.get(deliveryId);

    if (found) {
      return found;
    }

    const made: HomeTalkParts = { path: null, gradient: null, from: null, to: null };

    parts.current.set(deliveryId, made);

    return made;
  };

  const colourOf = (bot: BotSummary | undefined) => (bot ? COLOR_BY_ID.get(bot.face.color)?.hex : undefined);
  const openedTalk = shown.find((talk) => talk.deliveryId === opened?.deliveryId) ?? talks.find((talk) => talk.deliveryId === opened?.deliveryId);

  const walker = (talk: BotTalk, side: 'from' | 'to') => {
    const bot = bots.get(`${talk[side].instanceId}/${talk[side].botId}`);

    if (!bot) {
      return null;
    }

    return (
      <button
        aria-label={`${talk.from.name} and ${talk.to.name} are talking`}
        className={styles.walker}
        data-speaking={(side === 'to' && talk.state === 'answering') || undefined}
        key={`${talk.deliveryId}:${side}`}
        ref={(node) => {
          part(talk.deliveryId)[side] = node;
        }}
        // SAFETY: React passes the custom property --talk through style; CSSProperties only lacks its name.
        style={{ '--talk': colourOf(bot), opacity: 0 } as CSSProperties}
        type="button"
        onClick={(event) => {
          const box = event.currentTarget.getBoundingClientRect();

          const at = { x: box.left + box.width / 2, y: box.top + box.height / 2 };

          setOpened(opened?.deliveryId === talk.deliveryId ? null : { deliveryId: talk.deliveryId, at });
        }}
      >
        <BotFace
          body={bot.face.body}
          color={bot.face.color}
          mood={side === 'to' && talk.state === 'answering' ? 'thinking' : 'resting'}
          size={HOME_TALK.faceSize}
        />
      </button>
    );
  };

  return (
    <>
      <svg aria-hidden="true" className={styles.thread}>
        {shown.map((talk) => (
          <g key={talk.deliveryId}>
            <defs>
              <linearGradient
                gradientUnits="userSpaceOnUse"
                id={`home-talk-${talk.deliveryId}`}
                ref={(node) => {
                  part(talk.deliveryId).gradient = node;
                }}
              >
                <stop
                  offset="0"
                  stopColor={colourOf(bots.get(`${talk.from.instanceId}/${talk.from.botId}`))}
                  stopOpacity=".9"
                />
                <stop
                  offset=".5"
                  stopColor="#ffffff"
                  stopOpacity=".25"
                />
                <stop
                  offset="1"
                  stopColor={colourOf(bots.get(`${talk.to.instanceId}/${talk.to.botId}`))}
                  stopOpacity=".9"
                />
              </linearGradient>
            </defs>
            <path
              ref={(node) => {
                part(talk.deliveryId).path = node;
              }}
              stroke={`url(#home-talk-${talk.deliveryId})`}
              style={{ opacity: 0 }}
            />
          </g>
        ))}
      </svg>
      {shown.flatMap((talk) => [walker(talk, 'from'), walker(talk, 'to')])}
      {opened && openedTalk ? (
        <HomeTalkChat
          at={opened.at}
          from={bots.get(`${openedTalk.from.instanceId}/${openedTalk.from.botId}`)}
          talk={openedTalk}
          to={bots.get(`${openedTalk.to.instanceId}/${openedTalk.to.botId}`)}
          onClose={() => setOpened(null)}
          onOpen={() => {
            const isThread = openedTalk.threadName !== null;

            setOpened(null);

            if (isThread) {
              conversationsPick(openedTalk.to.instanceId, openedTalk.to.botId, openedTalk.conversationId);
            }

            onOpen(isThread ? openedTalk.to.instanceId : openedTalk.from.instanceId, isThread ? openedTalk.to.botId : openedTalk.from.botId);
          }}
        />
      ) : null}
    </>
  );
}
