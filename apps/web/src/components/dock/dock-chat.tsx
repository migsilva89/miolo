import { chatOpenUrl } from '../chat/chat.utils';
import { fileLinkOf } from '../file/file.utils';
import { HomeMini } from '../home/home-mini';
import styles from './dock.module.css';
import { dockAway } from './dock.utils';
import type { DockSeat } from '../../types/dock.types';
import type { DockEdge } from '@miolo/contracts';

interface DockChatProps {
  seat: DockSeat;
  edge: DockEdge;
  isPinned: boolean;
  isLeaving: boolean;
  isStill: boolean;
  onPin: () => void;
  onOpen: (instanceId: string, botId: string) => void;
  onClose: () => void;
}

export function DockChat({ seat, edge, isPinned, isLeaving, isStill, onPin, onOpen, onClose }: DockChatProps) {
  const anchor = document.querySelector<HTMLElement>(`[data-dock-item="${CSS.escape(seat.key)}"]`);

  if (!anchor) {
    return null;
  }

  const dockChatOpen = () => onOpen(seat.instanceId, seat.bot.id);

  return (
    <HomeMini
      isFixed
      anchor={anchor}
      bot={seat.bot}
      className={isStill ? styles.chatGlass : `${styles.chatGlass} ${styles.chat} ${isLeaving ? styles.chatLeaving : ''}`}
      instanceId={seat.instanceId}
      isPinned={isPinned}
      side={dockAway(edge)}
      onArtifact={dockChatOpen}
      onClose={onClose}
      onLink={(url) => (fileLinkOf(url) ? dockChatOpen() : chatOpenUrl(url))}
      onOpen={dockChatOpen}
      onPin={onPin}
      onThread={(other) => onOpen(other.instanceId, other.botId)}
    />
  );
}
