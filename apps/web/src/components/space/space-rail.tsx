import { BotFace, Tooltip } from '@miolo/ui';
import { Activity, Brain, CalendarClock, ListChecks, MoreHorizontal, PanelLeftClose, PanelLeftOpen, Plus, Settings } from 'lucide-react';
import { useState } from 'react';
import { useBotConversationsPickWaiting } from '../../hooks/use-bot-conversations';
import { ChatUnread } from '../chat/chat-unread';
import { chatBotMood, chatBotStyle } from '../chat/chat.utils';
import { SpaceBotMenu } from './space-bot-menu';
import styles from './space-rail.module.css';
import type { SpaceBotPane } from '../../types/space.types';
import type { BotSummary } from '@miolo/contracts';

const SPACE_RAIL_KEY = 'miolo.spaceRail.open';

const SPACE_RAIL_VIEWS = [
  { pane: 'agenda', label: 'Routines', Icon: CalendarClock },
  { pane: 'todos', label: 'Todos', Icon: ListChecks },
  { pane: 'memory', label: 'Memory', Icon: Brain },
  { pane: 'activity', label: 'Activity', Icon: Activity },
  { pane: 'settings', label: 'Bot settings', Icon: Settings },
] as const;

interface SpaceRailProps {
  canAdd: boolean;
  instanceId: string;
  bots: BotSummary[];
  botId: string | null;
  viewsBot: BotSummary | null;
  botPane: SpaceBotPane | null;
  openTodos: Partial<Record<string, number>>;
  onBot: (botId: string) => void;
  onBotPane: (pane: SpaceBotPane | null, botId?: string) => void;
  onChanged: () => Promise<void>;
  onRemoved: (botId: string) => void;
}

export function SpaceRail(props: SpaceRailProps) {
  const { canAdd, instanceId, bots, botId, viewsBot, botPane, openTodos } = props;
  const { onBot, onBotPane, onChanged, onRemoved } = props;
  const [isOpen, setIsOpen] = useState(() => localStorage.getItem(SPACE_RAIL_KEY) === 'true');
  const pickWaiting = useBotConversationsPickWaiting([{ id: instanceId, bots }]);
  const [menuId, setMenuId] = useState<string | null>(null);

  if (bots.length === 0 && !canAdd) {
    return null;
  }

  const toggleRail = () => {
    localStorage.setItem(SPACE_RAIL_KEY, String(!isOpen));
    setIsOpen(!isOpen);
  };

  return (
    <nav
      aria-label="Bots"
      className={styles.rail}
      data-open={isOpen || undefined}
    >
      <div
        aria-orientation="vertical"
        className={styles.list}
        role="tablist"
      >
        {bots.map((bot) => {
          const face = (
            <button
              aria-controls="space-chat"
              aria-label={bot.name}
              aria-selected={bot.id === botId}
              className={styles.bot}
              data-bot={bot.id}
              data-busy={(bot.busy && !bot.asking) || undefined}
              data-off={!bot.on || undefined}
              role="tab"
              style={chatBotStyle(bot.face.color)}
              tabIndex={bot.id === botId ? 0 : -1}
              type="button"
              onClick={() => {
                if (bot.id !== botId) {
                  pickWaiting(instanceId, bot.id);
                }

                onBot(bot.id);
              }}
              onKeyDown={(event) => {
                const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
                const index = bots.findIndex((candidate) => candidate.id === bot.id);
                const next = step === undefined ? undefined : bots.at((index + step) % bots.length);

                if (next) {
                  event.preventDefault();
                  onBot(next.id);
                  event.currentTarget.closest('[role="tablist"]')?.querySelector<HTMLButtonElement>(`[data-bot="${next.id}"]`)?.focus();
                }
              }}
            >
              <BotFace
                body={bot.face.body}
                color={bot.face.color}
                mood={chatBotMood(bot)}
                size={26}
              />
              {bot.asking ? <span aria-label="Asking you" className={styles.ask}>?</span> : (
                <ChatUnread
                  bot={bot}
                  className={styles.new}
                  instanceId={instanceId}
                />
              )}
              {openTodos[bot.id] ? <span aria-label={`${openTodos[bot.id]} open todos`} className={styles.todos}><ListChecks size={9} />{openTodos[bot.id]}</span> : null}
              {isOpen ? <span className={styles.name}>{bot.name}</span> : null}
            </button>
          );

          return (
            <div
              className={styles.row}
              key={bot.id}
              onContextMenu={(event) => {
                event.preventDefault();
                setMenuId(bot.id);
              }}
            >
              {isOpen ? face : <Tooltip content={bot.name} side="right">{face}</Tooltip>}
              <SpaceBotMenu
                bot={bot}
                instanceId={instanceId}
                open={menuId === bot.id}
                trigger={(
                  <button
                    aria-label={`${bot.name} options`}
                    className={styles.more}
                    tabIndex={isOpen ? 0 : -1}
                    type="button"
                  ><MoreHorizontal size={15} /></button>
                )}
                onChanged={onChanged}
                onOpenChange={(open) => setMenuId(open ? bot.id : null)}
                onRemoved={() => onRemoved(bot.id)}
                onSettings={() => onBotPane('settings', bot.id)}
              />
            </div>
          );
        })}
      </div>
      {canAdd ? (
        <Tooltip content="New bot" side="right">
          <button
            aria-label="New bot"
            aria-pressed={botPane === 'new'}
            className={styles.add}
            type="button"
            onClick={() => onBotPane(botPane === 'new' ? null : 'new')}
          >
            <Plus size={16} />
            {isOpen ? <span className={styles.name}>New bot</span> : null}
          </button>
        </Tooltip>
      ) : null}
      {viewsBot ? (
        <fieldset aria-label={`${viewsBot.name}'s views`} className={styles.views}>
          {SPACE_RAIL_VIEWS.map(({ pane, label, Icon }) => {
            const view = (
              <button
                aria-label={`${viewsBot.name}'s ${label.toLowerCase()}`}
                aria-pressed={botPane === pane}
                className={styles.add}
                type="button"
                onClick={() => onBotPane(botPane === pane ? null : pane)}
              >
                <Icon size={16} />
                {isOpen ? <span className={styles.name}>{label}</span> : null}
              </button>
            );

            return isOpen ? <span key={pane}>{view}</span> : (
              <Tooltip
                content={label}
                key={pane}
                side="right"
              >{view}</Tooltip>
            );
          })}
        </fieldset>
      ) : null}
      <Tooltip content={isOpen ? 'Hide names' : 'Show names'} side="right">
        <button
          aria-expanded={isOpen}
          aria-label={isOpen ? 'Hide names' : 'Show names'}
          className={styles.toggle}
          type="button"
          onClick={toggleRail}
        >{isOpen ? <PanelLeftClose size={16} /> : <PanelLeftOpen size={16} />}</button>
      </Tooltip>
    </nav>
  );
}
