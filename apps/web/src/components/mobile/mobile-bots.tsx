import { BotFace } from '@miolo/ui';
import { chatBotMood } from '../chat/chat.utils';
import styles from './mobile-home.module.css';
import type { BotSummary, InstanceSummary } from '@miolo/contracts';

interface MobileBotsRowProps {
  instance: InstanceSummary;
  bot: BotSummary;
  line: string;
  onChat: (instanceId: string, botId: string) => void;
}

function MobileBotsRow({ instance, bot, line, onChat }: MobileBotsRowProps) {
  return (
    <button
      className={styles.row}
      type="button"
      onClick={() => onChat(instance.id, bot.id)}
    >
      <BotFace
        body={bot.face.body}
        color={bot.face.color}
        mood={chatBotMood(bot)}
        size={26}
      />
      <span className={styles.text}>
        <strong>{bot.name}</strong>
        <span className={styles.sub}>{line}</span>
      </span>
      {bot.asking ? <span className={styles.dot} /> : null}
    </button>
  );
}

interface MobileBotsProps {
  instances: InstanceSummary[];
  onChat: (instanceId: string, botId: string) => void;
}

export function MobileBots({ instances, onChat }: MobileBotsProps) {
  const all = instances.flatMap((instance) => instance.bots.map((bot) => ({ instance, bot })));
  const asking = all.filter(({ bot }) => bot.on && bot.asking);
  const others = all.filter(({ bot }) => !(bot.on && bot.asking));
  const lineOf = (instance: InstanceSummary, bot: BotSummary) => [instance.parts.length > 0 ? instance.label : 'Without a space', bot.on ? null : 'off'].filter(Boolean).join(' · ');

  return (
    <div className={styles.home}>
      <header className={styles.top}><h1>Bots</h1></header>
      {asking.length > 0 ? (
        <>
          <h2 className={styles.section}><span>Waiting for you</span><span>{asking.length}</span></h2>
          <div className={styles.list}>
            {asking.map(({ instance, bot }) => (
              <MobileBotsRow
                bot={bot}
                instance={instance}
                key={`${instance.id}/${bot.id}`}
                line="Waiting for your answer"
                onChat={onChat}
              />
            ))}
          </div>
        </>
      ) : null}
      <h2 className={styles.section}><span>All bots</span><span>{others.length}</span></h2>
      <div className={styles.list}>
        {others.map(({ instance, bot }) => (
          <MobileBotsRow
            bot={bot}
            instance={instance}
            key={`${instance.id}/${bot.id}`}
            line={lineOf(instance, bot)}
            onChat={onChat}
          />
        ))}
      </div>
    </div>
  );
}
