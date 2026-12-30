import { BOT_NO_SPACE } from '@miolo/contracts';
import { BotFace, ModuleIcon, Tooltip } from '@miolo/ui';
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen, Plus, Settings } from 'lucide-react';
import { motion, MotionConfig, Reorder } from 'motion/react';
import { useState } from 'react';
import { useBotSeenMap } from '../../hooks/use-bot-seen';
import { useNavBeyond } from '../../hooks/use-nav-beyond';
import { SPACE_NAV_SIGN_TEXTS, spaceNavUnfolded } from '../../types/space.types';
import { chatBotMood } from '../chat/chat.utils';
import styles from './space-nav.module.css';
import { spaceKeyName, spaceNavSign, spaceOrdered, spaceSwitchable } from './space.utils';
import type { SpaceNavSign } from '../../types/space.types';
import type { BotSummary, InstanceSummary } from '@miolo/contracts';
import type { ReactElement } from 'react';

const SPACE_NAV_KEY = 'miolo.spaceNav.open';
const SPACE_NAV_UNFOLDED_KEY = 'miolo.spaceNav.unfolded';

interface SpaceNavProps {
  instances: InstanceSummary[];
  icons: Partial<Record<string, string>>;
  currentId: string;
  botId: string | null;
  onSpace: (instanceId: string) => void;
  onBot: (instanceId: string, botId: string) => void;
  onOrder: (instanceIds: string[]) => Promise<void>;
  onAddSpace: () => void;
  onSettings: () => void;
}

export function SpaceNav({ instances, icons, currentId, botId, onSpace, onBot, onOrder, onAddSpace, onSettings }: SpaceNavProps) {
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
  const [order, setOrder] = useState<string[] | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const spaces = spaceOrdered(spaceSwitchable(instances), order);
  const loose = instances.find((instance) => instance.id === BOT_NO_SPACE)?.bots ?? [];

  const seen = useBotSeenMap();

  const calling = instances.flatMap((instance) => instance.bots.map((bot) => ({ key: `${instance.id}/${bot.id}`, sign: spaceNavSign(instance.id, [bot], seen) })))
    .filter(({ sign }) => sign !== null && sign.kind !== 'working')
    .map(({ key }) => key);

  const { list, beyond, reach } = useNavBeyond([...calling, currentId, ...unfolded, String(isOpen)].join(' '));

  const unfold = (next: string[]) => {
    localStorage.setItem(SPACE_NAV_UNFOLDED_KEY, JSON.stringify(next));
    setUnfolded(next);
  };

  const toggleNav = () => {
    localStorage.setItem(SPACE_NAV_KEY, String(!isOpen));
    setIsOpen(!isOpen);
  };

  const dropSpace = async () => {
    setDraggedId(null);

    if (order) {
      await onOrder(order).catch(() => undefined);
      setOrder(null);
    }
  };

  const tip = (label: string, row: ReactElement) => (isOpen ? row : (
    <Tooltip
      content={label}
      key={row.key ?? label}
      side={tipSide}
    >{row}</Tooltip>
  ));

  const dot = (sign: SpaceNavSign | null) => (sign ? (
    <span
      aria-hidden
      className={styles.dot}
      data-kind={sign.kind}
    />
  ) : null);

  const note = (sign: SpaceNavSign | null) => (sign ? <span className={styles.note} data-kind={sign.kind}>{SPACE_NAV_SIGN_TEXTS[sign.kind]}</span> : null);

  const calls = (sign: SpaceNavSign | null) => (sign && sign.kind !== 'working' ? '' : undefined);

  const botRow = (instanceId: string, bot: BotSummary, isKid: boolean) => {
    const sign = spaceNavSign(instanceId, [bot], seen);
    const label = sign ? `${bot.name}, ${SPACE_NAV_SIGN_TEXTS[sign.kind]}` : bot.name;

    return tip(label, (
      <button
        aria-label={label}
        aria-pressed={instanceId === currentId && bot.id === botId}
        className={styles.row}
        data-calls={calls(sign)}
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
          {dot(sign)}
        </span>
        <span className={styles.name}>{bot.name}</span>
        {note(sign)}
      </button>
    ));
  };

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
      {beyond.above ? (
        <button
          aria-label="Show the bot above that needs you"
          className={styles.beyond}
          data-side="above"
          type="button"
          onClick={() => reach('above')}
        ><ArrowUp size={12} /></button>
      ) : null}
      <motion.div
        layoutScroll
        className={styles.list}
        ref={list}
      >
        {loose.length > 0 ? (
          <>
            <p className={styles.label}><span>Bots</span></p>
            {loose.map((bot) => botRow(BOT_NO_SPACE, bot, false))}
          </>
        ) : null}
        <p className={styles.label}><span>Spaces</span></p>
        <MotionConfig reducedMotion="user">
          <Reorder.Group
            as="div"
            axis="y"
            className={styles.spaces}
            values={spaces.map(({ id }) => id)}
            onReorder={setOrder}
          >
            {spaces.map((space, index) => {
              const isCurrent = space.id === currentId;
              const isUnfolded = isCurrent || unfolded.includes(space.id);
              const sign = isUnfolded ? null : spaceNavSign(space.id, space.bots, seen);
              const caller = sign && sign.kind !== 'working' ? sign.bot : null;
              const label = sign ? `${space.label}, ${sign.bot.name} ${sign.kind === 'answered' ? 'has a new answer' : SPACE_NAV_SIGN_TEXTS[sign.kind]}` : space.label;

              return (
                <Reorder.Item
                  as="div"
                  className={styles.group}
                  data-dragged={draggedId === space.id || undefined}
                  data-unfolded={(isUnfolded && space.bots.length > 0) || undefined}
                  key={space.id}
                  layout="position"
                  tabIndex={undefined}
                  value={space.id}
                  onClickCapture={(event) => {
                    if (draggedId !== null) {
                      event.stopPropagation();
                    }
                  }}
                  onDragEnd={() => void dropSpace()}
                  onDragStart={() => setDraggedId(space.id)}
                >
                  <div className={styles.spaceRow}>
                    {tip(label, (
                      <button
                        aria-label={label}
                        aria-pressed={isCurrent ? botId === null : false}
                        className={styles.row}
                        data-calls={calls(sign)}
                        type="button"
                        onClick={() => (caller ? onBot(space.id, caller.id) : onSpace(space.id))}
                      >
                        <span className={styles.icon}>
                          <ModuleIcon
                            icon={icons[space.module] ?? null}
                            name={space.label}
                            size={16}
                          />
                          {dot(sign)}
                        </span>
                        <span className={styles.name} data-has-short={space.shortLabel === null ? undefined : ''}>{space.label}</span>
                        {space.shortLabel === null ? null : <span className={styles.short}>{space.shortLabel}</span>}
                        {note(sign)}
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
                </Reorder.Item>
              );
            })}
          </Reorder.Group>
        </MotionConfig>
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
      </motion.div>
      {beyond.below ? (
        <button
          aria-label="Show the bot below that needs you"
          className={styles.beyond}
          data-side="below"
          type="button"
          onClick={() => reach('below')}
        ><ArrowDown size={12} /></button>
      ) : null}
      <Tooltip
        content={isOpen ? 'Collapse sidebar' : 'Expand sidebar'}
        side={tipSide}
      >
        <button
          aria-expanded={isOpen}
          aria-label={isOpen ? 'Collapse sidebar' : 'Expand sidebar'}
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
