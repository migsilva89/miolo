import { BotFace, COLOR_BY_ID, Tooltip } from '@miolo/ui';
import { useBotSeenDone, useBotSeenUnread } from '../../hooks/use-bot-seen';
import styles from './dock.module.css';
import type { DockSeat } from '../../types/dock.types';
import type { DockEdge, DockSettings } from '@miolo/contracts';
import type { BotFaceMood } from '@miolo/ui';
import type { CSSProperties, MouseEvent } from 'react';

interface DockFaceProps {
  seat: DockSeat;
  busySign: DockSettings['busy'];
  hasSigns: boolean;
  side: DockEdge;
  isChatting: boolean;
  onOpen: (seat: DockSeat) => void;
  onMenu: (seat: DockSeat, event: MouseEvent) => void;
  onPress: (isDown: boolean) => void;
}

export function DockFace({ seat, busySign, hasSigns, side, isChatting, onOpen, onMenu, onPress }: DockFaceProps) {
  const { bot } = seat;
  const isUnread = useBotSeenUnread(seat.instanceId, bot) && !bot.busy;
  const isDone = useBotSeenDone(seat.key) && !bot.busy;
  const isBusy = hasSigns && bot.busy && !bot.asking && busySign === 'bar';

  const dockFaceMood = (): BotFaceMood => {
    if (bot.asking) {
      return 'asking';
    }

    return bot.busy ? 'thinking' : 'resting';
  };

  const dockFaceBadge = () => {
    if (bot.asking) {
      return (
        <span
          aria-label="asks you"
          className={`${styles.badge} ${styles.asks}`}
          key="asks"
        >?</span>
      );
    }

    if (seat.isFailed) {
      return (
        <span
          aria-label="a routine failed"
          className={`${styles.badge} ${styles.failed}`}
          key="failed"
        >!</span>
      );
    }

    if (isDone) {
      return (
        <span
          aria-label="finished a job"
          className={`${styles.badge} ${styles.done}`}
          key="done"
        >✓</span>
      );
    }

    return isUnread ? (
      <span
        aria-label="new message"
        className={`${styles.badge} ${styles.unread}`}
        key="unread"
      />
    ) : null;
  };

  return (
    <Tooltip
      content={bot.name}
      side={side}
    >
      <button
        aria-label={bot.name}
        aria-pressed={isChatting}
        className={styles.face}
        data-busy={isBusy || undefined}
        // SAFETY: React passes the custom property --face through style; CSSProperties only lacks its name.
        style={{ '--face': COLOR_BY_ID.get(bot.face.color)?.hex } as CSSProperties}
        type="button"
        onClick={() => onOpen(seat)}
        onContextMenu={(event) => onMenu(seat, event)}
        onPointerCancel={() => onPress(false)}
        onPointerDown={(event) => onPress(event.button === 0)}
        onPointerLeave={() => onPress(false)}
        onPointerUp={() => onPress(false)}
      >
        <BotFace
          body={bot.face.body}
          color={bot.face.color}
          mood={dockFaceMood()}
          size={34}
        />
        {hasSigns ? dockFaceBadge() : null}
      </button>
    </Tooltip>
  );
}
