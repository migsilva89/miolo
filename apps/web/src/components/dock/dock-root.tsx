import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import { useBotSeenMap, useBotSeenMarkDone } from '../../hooks/use-bot-seen';
import { useDock } from '../../hooks/use-dock';
import { useDockHover } from '../../hooks/use-dock-hover';
import { useDockPlaced } from '../../hooks/use-dock-placed';
import { useInstances } from '../../hooks/use-instances';
import { noticeFinished } from '../../services/notice/notice.utils';
import { rpc } from '../../services/rpc/rpc.client';
import { DockChat } from './dock-chat';
import { DockColumn } from './dock-column';
import { DockMenu } from './dock-menu';
import { dockMotion } from './dock-motion.utils';
import { dockSpringEasing } from './dock-spring.utils';
import { DOCK_JOB_MS, DOCK_LEAVE_MS, DOCK_SPRINGS, DOCK_STRIP } from './dock.constants';
import styles from './dock.module.css';
import { dockEvery, dockLookVars, dockPicked, dockSeats, dockSend, dockSpot } from './dock.utils';
import type * as DockTypes from '../../types/dock.types';
import type { InstanceSummary } from '@miolo/contracts';
import type { CSSProperties, MouseEvent } from 'react';

const DOCK_POP = dockSpringEasing(...DOCK_SPRINGS.pop);

const DOCK_MOTION = dockMotion();

export function DockRoot() {
  const { instances } = useInstances({ isQuiet: true });
  const { settings: saved, isLoaded, routines, reload } = useDock();
  const placedEdge = useDockPlaced();
  const settings = { ...saved, edge: placedEdge ?? saved.edge };
  const seen = useBotSeenMap();
  const markDone = useBotSeenMarkDone();
  const [chat, setChat] = useState<{ key: string; isPinned: boolean; isLeaving: boolean } | null>(null);
  const [menu, setMenu] = useState<{ label: string; spot: DockTypes.DockMenuSpot; items: DockTypes.DockMenuItem[] } | null>(null);
  const busySince = useRef(new Map<string, number>());
  const motion = DOCK_MOTION;
  const known = instances ?? [];
  const every = dockEvery(known, routines);
  const seats = dockSeats(every, settings, seen);
  const chatSeat = seats.find((seat) => seat.key === chat?.key) ?? null;

  const dockChatClose = () => {
    setChat((current) => (current ? { ...current, isLeaving: true } : null));
    setTimeout(() => setChat((current) => (current?.isLeaving ? null : current)), DOCK_LEAVE_MS / 2);
  };

  const hover = useDockHover({
    settings,
    isHeld: Boolean(chat?.isPinned) || menu !== null,
    onPointer: motion.pointer,
    onShortcut: () => hover.toggle(),
    onAway: () => {
      if (chat && !chat.isPinned) {
        dockChatClose();
      }
    },
  });

  useLayoutEffect(() => {
    if (isLoaded) {
      motion.open(hover.isOpen);
    }
  }, [motion, isLoaded, hover.isOpen]);

  useLayoutEffect(() => {
    motion.look({
      edge: settings.edge,
      gain: settings.magnify ? settings.magnifyBy / 100 : 0,
      size: settings.size / 100,
      isStill: !settings.animate,
    });
  }, [motion, settings.edge, settings.magnify, settings.magnifyBy, settings.size, settings.animate]);

  useEffect(() => {
    Object.entries(dockLookVars(saved)).forEach(([name, value]) => document.documentElement.style.setProperty(name, value));
  }, [saved]);

  useEffect(() => {
    if (!menu) {
      return;
    }

    const dockMenuClose = (event: Event) => {
      if (event instanceof KeyboardEvent && event.key !== 'Escape') {
        return;
      }

      if (event.target instanceof Element && event.target.closest('[role="menu"]')) {
        return;
      }

      setMenu(null);
    };

    document.addEventListener('pointerdown', dockMenuClose);
    document.addEventListener('keydown', dockMenuClose);

    return () => {
      document.removeEventListener('pointerdown', dockMenuClose);
      document.removeEventListener('keydown', dockMenuClose);
    };
  }, [menu]);

  const dockFinished = useEffectEvent((listed: InstanceSummary[]) => {
    listed.forEach((instance) => instance.bots.forEach((bot) => {
      const key = `${instance.id}/${bot.id}`;

      if (bot.asking) {
        busySince.current.delete(key);

        return;
      }

      const took = noticeFinished(busySince.current, key, bot.busy);

      if (took !== null && took >= DOCK_JOB_MS && chat?.key !== key) {
        markDone(key);
      }
    }));
  });

  useEffect(() => {
    if (instances && isLoaded) {
      dockFinished(instances);
    }
  }, [instances, isLoaded]);

  const dockOpen = (seat: DockTypes.DockSeat) => {
    setMenu(null);

    if (chat?.key === seat.key && !chat.isLeaving) {
      dockChatClose();

      return;
    }

    setChat({
      key: seat.key,
      isPinned: chat?.isPinned ?? false,
      isLeaving: false,
    });
  };

  const dockPick = async (keys: string[]) => {
    await rpc.system.dock({ bots: keys }).catch(() => undefined);
    setMenu(null);
    reload();
  };

  const dockBrainMenu = (event: MouseEvent) => {
    event.preventDefault();
    setMenu({
      label: 'Miolo',
      spot: dockSpot(event.currentTarget, settings.edge),
      items: [
        { label: 'Open Miolo', onSelect: () => dockSend({ dock: { do: 'open' } }) },
        { label: 'Hide dock', onSelect: () => dockSend({ dock: { do: 'hide' } }) },
        { label: 'Quit Miolo', onSelect: () => dockSend({ dock: { do: 'quit' } }) },
      ],
    });
  };

  const dockFaceMenu = (seat: DockTypes.DockSeat, event: MouseEvent) => {
    event.preventDefault();

    if (settings.which === 'all') {
      return;
    }

    setMenu({
      label: seat.bot.name,
      spot: dockSpot(event.currentTarget, settings.edge),
      items: [{ label: `Remove ${seat.bot.name} from the dock`, onSelect: () => void dockPick(dockPicked(every, settings).filter((key) => key !== seat.key)) }],
    });
  };

  const dockAdd = (event: MouseEvent) => {
    const picked = dockPicked(every, settings);

    setMenu({
      label: 'Add a bot',
      spot: dockSpot(event.currentTarget, settings.edge),
      items: every.filter((seat) => !picked.includes(seat.key)).map((seat) => ({
        label: `${seat.bot.name} · ${known.find((instance) => instance.id === seat.instanceId)?.label ?? 'No space'}`,
        onSelect: () => void dockPick([...picked, seat.key]),
      })),
    });
  };

  if (!isLoaded) {
    return null;
  }

  return (
    <div
      className={styles.root}
      data-edge={settings.edge}
      data-still={!settings.animate || undefined}
      // SAFETY: React passes the custom properties through style; CSSProperties only lacks their names.
      style={{ '--dock-pop': DOCK_POP.easing, '--dock-pop-ms': `${DOCK_POP.ms}ms`, '--dock-strip-length': `${DOCK_STRIP.length}px` } as CSSProperties}
    >
      <DockColumn
        chatKey={chat?.key ?? null}
        instances={known}
        isOpen={hover.isOpen}
        motion={motion}
        seats={seats}
        settings={settings}
        onAdd={dockAdd}
        onBrain={() => dockSend({ dock: { do: 'open' } })}
        onBrainMenu={dockBrainMenu}
        onFace={dockOpen}
        onFaceMenu={dockFaceMenu}
      />
      {menu && hover.isOpen ? (
        <DockMenu
          items={menu.items}
          label={menu.label}
          spot={menu.spot}
        />
      ) : null}
      {chatSeat && chat && hover.isOpen ? (
        <DockChat
          edge={settings.edge}
          isLeaving={chat.isLeaving}
          isPinned={chat.isPinned}
          isStill={!settings.animate}
          key={chatSeat.key}
          seat={chatSeat}
          onClose={dockChatClose}
          onOpen={() => {
            dockChatClose();
            dockSend({ dock: { do: 'open', instanceId: chatSeat.instanceId, botId: chatSeat.bot.id } });
          }}
          onPin={() => setChat({ ...chat, isPinned: !chat.isPinned })}
        />
      ) : null}
    </div>
  );
}
