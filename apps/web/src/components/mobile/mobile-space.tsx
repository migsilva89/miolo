import { BotFace, GlassCard } from '@miolo/ui';
import { useCardData } from '../../hooks/use-card-data';
import { useModuleViews } from '../../hooks/use-module-views';
import { useSettings } from '../../hooks/use-settings';
import { chatBotMood } from '../chat/chat.utils';
import { ModuleBoundary } from '../module/module-boundary';
import { ModuleStyle } from '../module/module-style';
import styles from './mobile-space.module.css';
import type { InstanceSummary } from '@miolo/contracts';

interface MobileSpaceCardProps {
  instance: InstanceSummary;
  onBoard: () => void;
}

function MobileSpaceCard({ instance, onBoard }: MobileSpaceCardProps) {
  const views = useModuleViews();
  const Card = views?.[instance.module]?.card;

  if (!views) {
    return null;
  }

  return (
    <div className={styles.card}>
      {Card ? (
        <ModuleBoundary module={instance.module}>
          <Card
            instanceId={instance.id}
            label={instance.label}
            state={instance.state}
            onOpen={onBoard}
          />
        </ModuleBoundary>
      ) : (
        <GlassCard
          icon="🧩"
          level={instance.state.level}
          reason={instance.state.reason}
          title={instance.label}
          onOpen={onBoard}
        />
      )}
    </div>
  );
}

interface MobileSpacePeekProps {
  instance: InstanceSummary;
  onBoard: () => void;
}

function MobileSpacePeek({ instance, onBoard }: MobileSpacePeekProps) {
  const { settings } = useSettings(instance.id);
  const { data } = useCardData(instance.id, instance.state.reason, instance.dataAt);
  const Peek = useModuleViews()?.[instance.module]?.peek;

  if (!Peek) {
    return null;
  }

  return (
    <div className={styles.peek}>
      <ModuleBoundary module={instance.module}>
        <ModuleStyle>
          <Peek
            changedAt={instance.changedAt}
            data={data}
            instanceId={instance.id}
            label={instance.label}
            settings={settings?.values ?? {}}
            state={instance.state}
            onOpen={onBoard}
          />
        </ModuleStyle>
      </ModuleBoundary>
    </div>
  );
}

interface MobileSpaceProps {
  instance: InstanceSummary;
  onBoard: () => void;
  onChat: (botId: string) => void;
}

export function MobileSpace({ instance, onBoard, onChat }: MobileSpaceProps) {
  const bots = instance.bots.filter((bot) => bot.on);

  const doing = (bot: InstanceSummary['bots'][number]) => {
    if (bot.asking) {
      return 'Waiting for you';
    }

    return bot.busy ? 'Working' : 'Resting';
  };

  return (
    <div className={styles.space}>
      <MobileSpaceCard instance={instance} onBoard={onBoard} />
      {instance.parts.includes('peek') ? <MobileSpacePeek instance={instance} onBoard={onBoard} /> : null}
      {instance.parts.includes('board') ? (
        <button
          className={styles.full}
          type="button"
          onClick={onBoard}
        >Open full Board</button>
      ) : null}
      {bots.length > 0 ? <h2 className={styles.section}>Bots</h2> : null}
      <div className={styles.bots}>
        {bots.map((bot) => (
          <button
            className={styles.bot}
            key={bot.id}
            type="button"
            onClick={() => onChat(bot.id)}
          >
            <BotFace
              body={bot.face.body}
              color={bot.face.color}
              mood={chatBotMood(bot)}
              size={28}
            />
            <span className={styles.text}>
              <strong>{bot.name}</strong>
              <span className={styles.sub}>{doing(bot)}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
