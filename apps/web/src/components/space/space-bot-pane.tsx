import { BotFace } from '@miolo/ui';
import { SPACE_BOT_PANE_TITLES } from '../../types/space.types';
import { ActivityList } from '../activity/activity-list';
import { chatBotMood } from '../chat/chat.utils';
import { MemoryPane } from '../memory/memory-pane';
import { PanelBotNew } from '../panel/panel-bot-new';
import { PanelBotSettings } from '../panel/panel-bot-settings';
import { RoutineList } from '../routine/routine-list';
import { TodoList } from '../todo/todo-list';
import styles from './space-bot-pane.module.css';
import type { SpaceBotPane as SpaceBotPaneName } from '../../types/space.types';
import type { BotSettingPage, BotSummary, InstanceSummary } from '@miolo/contracts';

interface SpaceBotPaneProps {
  space: InstanceSummary;
  spaceLabel: string;
  bot: BotSummary | null;
  pane: SpaceBotPaneName;
  page?: BotSettingPage | null;
  onCreated: (botId: string) => void;
  onChanged: () => Promise<void>;
}

export function SpaceBotPane({ space, spaceLabel, bot, pane, page = null, onCreated, onChanged }: SpaceBotPaneProps) {
  if (pane === 'new' || !bot) {
    return (
      <PanelBotNew
        bots={space.bots}
        instanceId={space.id}
        module={space.module}
        spaceLabel={spaceLabel}
        onCreated={onCreated}
      />
    );
  }

  if (pane === 'settings') {
    return (
      <PanelBotSettings
        isBeside
        botId={bot.id}
        instanceId={space.id}
        key={`${space.id}/${bot.id}/${page ?? ''}`}
        on={bot.on}
        page={page}
        spaceLabel={spaceLabel}
        onBack={null}
        onSaved={() => void onChanged()}
      />
    );
  }

  const body = () => {
    if (pane === 'agenda') {
      return (
        <RoutineList
          botId={bot.id}
          botName={bot.name}
          instanceId={space.id}
          key={bot.id}
        />
      );
    }

    if (pane === 'todos') {
      return (
        <TodoList
          botId={bot.id}
          botName={bot.name}
          instanceId={space.id}
          key={bot.id}
        />
      );
    }

    if (pane === 'memory') {
      return (
        <MemoryPane
          botId={bot.id}
          instanceId={space.id}
          key={bot.id}
          name={bot.name}
        />
      );
    }

    return (
      <ActivityList
        botId={bot.id}
        botName={bot.name}
        instanceId={space.id}
        key={bot.id}
      />
    );
  };

  return (
    <>
      <header className={styles.head}>
        <BotFace
          body={bot.face.body}
          color={bot.face.color}
          mood={chatBotMood(bot)}
          size={20}
        />
        <span className={styles.title}>
          <strong>{bot.name}</strong>
          {SPACE_BOT_PANE_TITLES[pane]}
        </span>
      </header>
      {body()}
    </>
  );
}
