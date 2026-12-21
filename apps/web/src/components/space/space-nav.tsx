import { BOT_NO_SPACE } from '@miolo/contracts';
import { BotFace, ModuleIcon, Tooltip } from '@miolo/ui';
import { ChevronDown, ChevronRight, House, PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen, Plus, Settings } from 'lucide-react';
import { useState } from 'react';
import { spaceNavUnfolded } from '../../types/space.types';
import { chatBotMood } from '../chat/chat.utils';
import styles from './space-nav.module.css';
import { spaceKeyName, spaceSwitchable } from './space.utils';
import type { BotSummary, InstanceSummary } from '@miolo/contracts';
import type { ReactElement } from 'react';

const SPACE_NAV_KEY = 'miolo.spaceNav.open';
const SPACE_NAV_UNFOLDED_KEY = 'miolo.spaceNav.unfolded';

interface SpaceNavProps {
  instances: InstanceSummary[];
  icons: Partial<Record<string, string>>;
  currentId: string;
  botId: string | null;
  onHome: () => void;
  onSpace: (instanceId: string) => void;
  onBot: (instanceId: string, botId: string) => void;
  onAddSpace: () => void;
  onSettings: () => void;
}

export function SpaceNav({ instances, icons, currentId, botId, onHome, onSpace, onBot, onAddSpace, onSettings }: SpaceNavProps) {
  const [isOpen, setIsOpen] = useState(() => localStorage.getItem(SPACE_NAV_KEY) === 'true');

  const [unfolded, setUnfolded] = useState(() => {
    try {
      return spaceNavUnfolded.parse(JSON.parse(localStorage.getItem(SPACE_NAV_UNFOLDED_KEY) ?? '[]'));
    } catch {
      return spaceNavUnfolded.parse([]);
    }
  });

  const side = document.documentElement.dataset.navSide === 'left' ? 'left' : 'right';
  const tipSide = side === 'left' ? 'right' : 'left';
  const spaces = spaceSwitchable(instances);
  const loose = instances.find((instance) => instance.id === BOT_NO_SPACE)?.bots ?? [];

  const unfold = (next: string[]) => {
    localStorage.setItem(SPACE_NAV_UNFOLDED_KEY, JSON.stringify(next));
    setUnfolded(next);
  };

  const toggleNav = () => {
    localStorage.setItem(SPACE_NAV_KEY, String(!isOpen));
    setIsOpen(!isOpen);
  };

  const tip = (label: string, row: ReactElement) => (isOpen ? row : (
    <Tooltip
      content={label}
      key={row.key ?? label}
      side={tipSide}
    >{row}</Tooltip>
  ));

  const sign = (bots: BotSummary[]) => {
    if (bots.some((bot) => bot.asking)) {
      return (
        <span
          aria-label="Asks you"
          className={styles.dot}
          data-asking=""
        />
      );
    }

    return bots.some((bot) => bot.busy) ? <span aria-label="Working" className={styles.dot} /> : null;
  };

  const botRow = (instanceId: string, bot: BotSummary, isKid: boolean) => tip(bot.name, (
    <button
      aria-label={bot.name}
      aria-pressed={instanceId === currentId && bot.id === botId}
      className={styles.row}
      data-kid={isKid || undefined}
      data-off={!bot.on || undefined}
      key={`${instanceId}/${bot.id}`}
      type="button"
      onClick={() => onBot(instanceId, bot.id)}
    >
      <span className={styles.icon}>
        <BotFace
          body={bot.face.body}
          color={bot.face.color}
          mood={chatBotMood(bot)}
          size={isKid ? 18 : 22}
        />
        {sign([bot])}
      </span>
      <span className={styles.name}>{bot.name}</span>
      {bot.asking || bot.busy ? <span className={styles.note}>{bot.asking ? 'asks you' : 'working'}</span> : null}
    </button>
  ));

  const ToggleIcon = {
    left: isOpen ? PanelLeftClose : PanelLeftOpen,
    right: isOpen ? PanelRightClose : PanelRightOpen,
  }[side];

  return (
    <nav
      aria-label="Spaces and bots"
      className={styles.nav}
      data-open={isOpen || undefined}
    >
      {tip('Home', (
        <button
          aria-label="Home"
          className={styles.row}
          type="button"
          onClick={onHome}
        >
          <span className={styles.icon}><House size={16} /></span>
          <span className={styles.name}>Home</span>
        </button>
      ))}
      <div className={styles.list}>
        {loose.length > 0 ? (
          <>
            <p className={styles.label}><span>Bots</span></p>
            {loose.map((bot) => botRow(BOT_NO_SPACE, bot, false))}
          </>
        ) : null}
        <p className={styles.label}><span>Spaces</span></p>
        {spaces.map((space, index) => {
          const isCurrent = space.id === currentId;
          const isUnfolded = isCurrent || unfolded.includes(space.id);

          return (
            <div
              className={styles.group}
              data-unfolded={(isUnfolded && space.bots.length > 0) || undefined}
              key={space.id}
            >
              <div className={styles.spaceRow}>
                {tip(space.label, (
                  <button
                    aria-label={space.label}
                    aria-pressed={isCurrent ? botId === null : false}
                    className={styles.row}
                    type="button"
                    onClick={() => onSpace(space.id)}
                  >
                    <span className={styles.icon}>
                      <ModuleIcon
                        icon={icons[space.module] ?? null}
                        name={space.label}
                        size={16}
                      />
                      {isUnfolded ? null : sign(space.bots)}
                    </span>
                    <span className={styles.name}>{space.label}</span>
                    {index < 9 ? <span className={styles.key}>{spaceKeyName(index + 1)}</span> : null}
                  </button>
                ))}
                {isOpen && space.bots.length > 0 && !isCurrent ? (
                  <button
                    aria-expanded={isUnfolded}
                    aria-label={`${isUnfolded ? 'Hide' : 'Show'} the bots of ${space.label}`}
                    className={styles.fold}
                    type="button"
                    onClick={() => unfold(isUnfolded ? unfolded.filter((id) => id !== space.id) : [...unfolded, space.id])}
                  >{isUnfolded ? <ChevronDown size={12} /> : <ChevronRight size={12} />}</button>
                ) : null}
              </div>
              {isUnfolded ? space.bots.map((bot) => botRow(space.id, bot, true)) : null}
            </div>
          );
        })}
        {tip('New space', (
          <button
            aria-label="New space"
            className={styles.row}
            data-muted=""
            type="button"
            onClick={onAddSpace}
          >
            <span className={styles.icon}><Plus size={16} /></span>
            <span className={styles.name}>New space</span>
          </button>
        ))}
        {tip('Settings', (
          <button
            aria-label="Settings"
            className={styles.row}
            data-muted=""
            type="button"
            onClick={onSettings}
          >
            <span className={styles.icon}><Settings size={15} /></span>
            <span className={styles.name}>Settings</span>
          </button>
        ))}
      </div>
      <Tooltip
        content={isOpen ? 'Hide names' : 'Show names'}
        side={tipSide}
      >
        <button
          aria-expanded={isOpen}
          aria-label={isOpen ? 'Hide names' : 'Show names'}
          className={styles.row}
          type="button"
          onClick={toggleNav}
        >
          <span className={styles.icon}><ToggleIcon size={16} /></span>
        </button>
      </Tooltip>
    </nav>
  );
}
