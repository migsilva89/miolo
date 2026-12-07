import { Tooltip } from '@miolo/ui';
import { Plus } from 'lucide-react';
import { useEffect } from 'react';
import { useBotSeenMap } from '../../hooks/use-bot-seen';
import { DockBrain } from './dock-brain';
import { DockFace } from './dock-face';
import styles from './dock.module.css';
import { dockAway } from './dock.utils';
import type { DockSeat } from '../../types/dock.types';
import type { dockMotion } from './dock-motion.utils';
import type { DockSettings, InstanceSummary } from '@miolo/contracts';
import type { MouseEvent } from 'react';

interface DockColumnProps {
  instances: InstanceSummary[];
  seats: DockSeat[];
  settings: DockSettings;
  motion: ReturnType<typeof dockMotion>;
  chatKey: string | null;
  isOpen: boolean;
  onBrain: () => void;
  onBrainMenu: (event: MouseEvent) => void;
  onFace: (seat: DockSeat) => void;
  onFaceMenu: (seat: DockSeat, event: MouseEvent) => void;
  onAdd: (event: MouseEvent) => void;
}

export function DockColumn({ instances, seats, settings, motion, chatKey, isOpen, onBrain, onBrainMenu, onFace, onFaceMenu, onAdd }: DockColumnProps) {
  const tipSide = dockAway(settings.edge);
  const seen = useBotSeenMap();
  const isAsking = seats.some((seat) => seat.bot.asking);
  const isNews = seats.some((seat) => !seat.bot.busy && (seat.bot.answeredAt ?? 0) > (seen[seat.key] ?? 0));

  const dockColumnState = () => {
    if (isAsking) {
      return 'asks';
    }

    return isNews ? 'news' : 'dim';
  };

  const isStrip = settings.hide && settings.strip;

  useEffect(() => {
    motion.kick();
  });

  const dockColumnMount = (node: HTMLDivElement | null) => {
    motion.mount(node);
  };

  return (
    <div
      className={styles.column}
      ref={dockColumnMount}
    >
      <div className={styles.place}>
        <nav
          aria-label="Bot dock"
          className={styles.dock}
          data-ask-style={settings.askStyle}
          data-dock-hit={isOpen || undefined}
          data-dock-part="dock"
          data-state={dockColumnState()}
          data-strip={isStrip || undefined}
        >
          <i
            aria-hidden="true"
            className={styles.glow}
            data-dock-part="glow"
          />
          <i
            aria-hidden="true"
            className={styles.glass}
            data-dock-part="glass"
          />
          <div
            className={styles.items}
            data-dock-part="items"
          >
            <div data-dock-item="brain">
              <DockBrain
                instances={instances}
                isOpen={isOpen}
                onMenu={onBrainMenu}
                onOpen={onBrain}
              />
            </div>
            <div data-dock-item="line">
              <i
                aria-hidden="true"
                className={styles.line}
              />
            </div>
            {seats.map((seat) => (
              <div
                data-dock-item={seat.key}
                data-dock-seat=""
                key={seat.key}
              >
                <DockFace
                  busySign={settings.busy}
                  hasSigns={settings.signs}
                  isChatting={chatKey === seat.key}
                  seat={seat}
                  side={tipSide}
                  onMenu={onFaceMenu}
                  onOpen={onFace}
                  onPress={(isDown) => motion.press(seat.key, isDown)}
                />
              </div>
            ))}
            {settings.which === 'picked' ? (
              <div data-dock-item="add">
                <Tooltip
                  content="Add a bot"
                  side={tipSide}
                >
                  <button
                    aria-label="Add a bot"
                    className={styles.add}
                    type="button"
                    onClick={onAdd}
                  >
                    <Plus size={16} />
                  </button>
                </Tooltip>
              </div>
            ) : null}
          </div>
        </nav>
      </div>
    </div>
  );
}
