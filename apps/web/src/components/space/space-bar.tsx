import { BOT_NO_SPACE } from '@miolo/contracts';
import { BotFace, DialogClose, ModuleIcon, Tooltip } from '@miolo/ui';
import { FileChartColumn, Globe, LayoutGrid, Maximize2, Minimize2, PenLine, Settings, SquareTerminal, Workflow, X } from 'lucide-react';
import { useModuleIcons } from '../../hooks/use-module-icons';
import { ChatModel } from '../chat/chat-model';
import { chatBotMood } from '../chat/chat.utils';
import { SpaceBarTool } from './space-bar-tool';
import { SpaceRefresh } from './space-refresh';
import { SpaceShelf } from './space-shelf';
import styles from './space-window.module.css';
import type { SpacePane, SpaceTab } from '../../types/space.types';
import type { BotSummary, InstanceSummary } from '@miolo/contracts';
import type { ReactNode } from 'react';

interface SpaceBarProps {
  instance: InstanceSummary;
  loose: BotSummary | null;
  pane: SpacePane | null;
  tabs: SpaceTab[];
  shownTab: SpaceTab | null;
  isExpanded: boolean;
  isTerminal: boolean;
  hasBoard: boolean;
  hasShelf: boolean;
  chatBot: BotSummary | null;
  send: ReactNode;
  strip: ReactNode;
  isChatShown: boolean;
  onPane: (pane: SpacePane | null) => void;
  onTab: (tab: SpaceTab) => void;
  onCloseTab: (tab: SpaceTab) => void;
  onBotPane: () => void;
  onExpand: () => void;
  onTerminal: () => void;
  onModelPage: () => void;
}

export function SpaceBar(props: SpaceBarProps) {
  const { send, strip, instance, loose, pane, tabs, shownTab, isExpanded, isTerminal, hasBoard, hasShelf, chatBot, isChatShown } = props;
  const { onPane, onTab, onCloseTab, onBotPane, onExpand, onTerminal, onModelPage } = props;
  const icons = useModuleIcons();
  const isBotShown = pane === 'bot';

  const tool = (tab: SpaceTab, label: string, Icon: typeof Globe) => (
    <SpaceBarTool
      Icon={Icon}
      isOpen={tabs.includes(tab)}
      isShown={shownTab === tab}
      label={label}
      onClick={() => (shownTab === tab ? onPane(null) : onTab(tab))}
      onClose={() => onCloseTab(tab)}
    />
  );

  const ExpandIcon = isExpanded ? Minimize2 : Maximize2;
  const isHomeWeb = instance.id === BOT_NO_SPACE && !loose;
  const homeTitles = new Map([['whiteboards', 'Whiteboards'], ['media', 'Media & Artifacts'], ['artifacts', 'Media & Artifacts']]);
  const homeTitle = homeTitles.get(pane ?? '') ?? 'Web';

  return (
    <div className={styles.bar}>
      {loose ? (
        <button
          aria-label={`${loose.name}'s settings`}
          aria-pressed={isBotShown}
          className={styles.botName}
          type="button"
          onClick={onBotPane}
        >
          <BotFace
            body={loose.face.body}
            color={loose.face.color}
            mood={chatBotMood(loose)}
            size={18}
          />
          {loose.name}
        </button>
      ) : (
        <span className={styles.title}>
          {icons[instance.module] ? (
            <ModuleIcon
              icon={icons[instance.module] ?? null}
              name={instance.label}
              size={16}
            />
          ) : null}
          {isHomeWeb ? homeTitle : instance.label}
        </span>
      )}
      {isHomeWeb && (pane === 'media' || pane === 'artifacts') ? (
        <SpaceShelf
          shown={pane}
          onShow={onPane}
        />
      ) : null}
      {chatBot && isChatShown ? (
        <span className={styles.model} data-shown={isBotShown || undefined}>
          <ChatModel
            bot={chatBot}
            instanceId={instance.id}
            key={`${instance.id}/${chatBot.id}`}
            onModelPage={onModelPage}
          />
        </span>
      ) : null}
      {isHomeWeb || !strip ? <span className={styles.grow} /> : strip}
      {isHomeWeb ? send : null}
      {loose || !hasBoard ? null : (
        <>
          {tool('board', 'Board', LayoutGrid)}
          <span className={styles.divider} />
        </>
      )}
      {isHomeWeb ? null : (
        <>
          {hasShelf ? tool('artifacts', 'Media & Artifacts', FileChartColumn) : null}
          {tool('web', 'Web', Globe)}
          {tool('whiteboards', 'Whiteboards', PenLine)}
          {instance.id === BOT_NO_SPACE ? null : tool('workflows', 'Workflows', Workflow)}
          <SpaceBarTool
            Icon={SquareTerminal}
            isOpen={isTerminal}
            isShown={isTerminal}
            label="Terminal"
            onClick={onTerminal}
          />
          <span className={styles.divider} />
        </>
      )}
      {loose || isHomeWeb ? null : (
        <>
          <SpaceRefresh instance={instance} />
          <Tooltip content="Space settings" side="bottom">
            <button
              aria-label="Space settings"
              aria-pressed={pane === 'space'}
              className={styles.tool}
              type="button"
              onClick={() => onPane(pane === 'space' ? null : 'space')}
            ><Settings size={15} /></button>
          </Tooltip>
          <span className={styles.divider} />
        </>
      )}
      <Tooltip content={isExpanded ? 'Shrink' : 'Expand'} side="bottom">
        <button
          aria-label={isExpanded ? 'Shrink' : 'Expand'}
          className={styles.tool}
          type="button"
          onClick={onExpand}
        ><ExpandIcon size={14} /></button>
      </Tooltip>
      <span className={styles.divider} />
      <Tooltip content={`Close ${loose ? loose.name : 'space'}`} side="bottom">
        <DialogClose aria-label={`Close ${loose ? loose.name : 'space'}`} className={styles.tool}><X size={15} /></DialogClose>
      </Tooltip>
    </div>
  );
}
