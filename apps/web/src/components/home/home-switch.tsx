import { BOT_NO_SPACE } from '@miolo/contracts';
import { BotFace, Dialog, DialogContent, ModuleIcon } from '@miolo/ui';
import { useEffect, useState } from 'react';
import { chatBotMood } from '../chat/chat.utils';
import frame from '../dialog/dialog-frame.module.css';
import { spaceRecentAll, spaceSwitchable, spaceSwitchKeyName } from '../space/space.utils';
import styles from './home-switch.module.css';
import { homeSwitchBots, homeSwitchSpaces } from './home.utils';
import type { SpaceSwitchMode } from '../../types/space.types';
import type { InstanceSummary } from '@miolo/contracts';
import type { MouseEvent } from 'react';

interface HomeSwitchProps {
  mode: SpaceSwitchMode;
  instances: InstanceSummary[];
  currentId: string | null;
  icons: Partial<Record<string, string>>;
  onClose: () => void;
  onSpace: (instanceId: string) => void;
  onBot: (instanceId: string, botId: string) => void;
}

export function HomeSwitch({ mode, instances, currentId, icons, onClose, onSpace, onBot }: HomeSwitchProps) {
  const spaces = homeSwitchSpaces(spaceSwitchable(instances), spaceRecentAll(), currentId);
  const bots = homeSwitchBots(instances);
  const [row, setRow] = useState(0);
  const [index, setIndex] = useState(() => (spaces[0]?.id === currentId && spaces.length > 1 ? 1 : 0));
  const sizes = [spaces.length, bots.length];

  const pick = (pickedRow: number, pickedIndex: number) => {
    const space = spaces.at(pickedIndex);
    const each = bots.at(pickedIndex);

    onClose();

    if (pickedRow === 0 && space) {
      onSpace(space.id);
    } else if (pickedRow === 1 && each) {
      onBot(each.space.id, each.bot.id);
    }
  };

  useEffect(() => {
    const move = (nextRow: number, step: number) => {
      const size = sizes[nextRow] ?? 0;

      if (size > 0) {
        setRow(nextRow);
        setIndex((nextRow === row ? index + step + size : Math.min(index, size - 1) + size) % size);
      }
    };

    const walk = (step: number) => {
      const total = spaces.length + bots.length;
      const next = ((row === 0 ? index : spaces.length + index) + step + total) % total;

      setRow(next < spaces.length ? 0 : 1);
      setIndex(next < spaces.length ? next : next - spaces.length);
    };

    const keyDown = (event: KeyboardEvent) => {
      const steps = new Map([
        ['Tab', () => walk(event.shiftKey ? -1 : 1)],
        ['ArrowRight', () => move(row, 1)],
        ['ArrowLeft', () => move(row, -1)],
        ['ArrowDown', () => move(1, 0)],
        ['ArrowUp', () => move(0, 0)],
        ['Enter', () => pick(row, index)],
      ]);

      const step = steps.get(event.key);

      if (step) {
        event.preventDefault();
        event.stopPropagation();
        step();
      }
    };

    const keyUp = (event: KeyboardEvent) => {
      if (mode === 'held' && event.key === 'Control') {
        pick(row, index);
      }
    };

    window.addEventListener('keydown', keyDown, true);
    window.addEventListener('keyup', keyUp, true);

    return () => {
      window.removeEventListener('keydown', keyDown, true);
      window.removeEventListener('keyup', keyUp, true);
    };
  });

  const tileProps = (tileRow: number, tileIndex: number) => ({
    'aria-pressed': row === tileRow && index === tileIndex,
    className: styles.tile,
    onClick: () => pick(tileRow, tileIndex),
    onContextMenu: (event: MouseEvent) => {
      event.preventDefault();
      pick(tileRow, tileIndex);
    },
    onPointerMove: () => {
      setRow(tileRow);
      setIndex(tileIndex);
    },
  });

  return (
    <Dialog
      open
      onOpenChange={(next) => {
        if (!next) {
          onClose();
        }
      }}
    >
      <DialogContent
        bare
        data-browser-mask
        className={styles.panel}
        overlayClassName={frame.backdrop}
        title="Switch space or bot"
        onOpenAutoFocus={(event) => {
          const content = event.currentTarget;

          event.preventDefault();

          if (content instanceof HTMLElement) {
            content.focus();
          }
        }}
      >
        <p className={styles.label}>Spaces</p>
        <div
          className={styles.row}
          data-dim={row !== 0 || undefined}
        >
          {spaces.map((space, spaceIndex) => (
            <button
              key={space.id}
              type="button"
              {...tileProps(0, spaceIndex)}
            >
              <span className={styles.icon}>
                <ModuleIcon
                  icon={icons[space.module] ?? null}
                  name={space.label}
                  size={26}
                />
              </span>
              <span className={styles.name}>{space.label}</span>
              <span className={styles.faces}>
                {space.bots.slice(0, 4).map((bot) => (
                  <BotFace
                    body={bot.face.body}
                    color={bot.face.color}
                    key={bot.id}
                    mood={chatBotMood(bot)}
                    size={14}
                  />
                ))}
              </span>
              {space.bots.some((bot) => bot.asking || bot.busy) ? (
                <span
                  aria-hidden="true"
                  className={styles.dot}
                  data-asking={space.bots.some((bot) => bot.asking) || undefined}
                />
              ) : null}
            </button>
          ))}
        </div>
        {bots.length > 0 ? (
          <>
            <p className={styles.label}>Bots</p>
            <div
              className={styles.row}
              data-dim={row !== 1 || undefined}
            >
              {bots.map(({ space, bot }, botIndex) => (
                <button
                  key={`${space.id}/${bot.id}`}
                  type="button"
                  {...tileProps(1, botIndex)}
                >
                  <BotFace
                    body={bot.face.body}
                    color={bot.face.color}
                    mood={chatBotMood(bot)}
                    size={44}
                  />
                  <span className={styles.name}>{bot.name}</span>
                  <span className={styles.space}>{space.id === BOT_NO_SPACE ? 'On its own' : space.label}</span>
                  {bot.asking || bot.busy ? (
                    <span
                      aria-hidden="true"
                      className={styles.dot}
                      data-asking={bot.asking || undefined}
                    />
                  ) : null}
                </button>
              ))}
            </div>
          </>
        ) : null}
        <p className={styles.keys}>
          {mode === 'held' ? `${spaceSwitchKeyName()} next, on to the bots · ⇧ back · let go to open` : 'Tab or arrows choose · ↵ open · esc close'}
        </p>
      </DialogContent>
    </Dialog>
  );
}
