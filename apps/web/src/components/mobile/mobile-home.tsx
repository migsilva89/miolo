import { BotFace } from '@miolo/ui';
import { chatBotMood } from '../chat/chat.utils';
import { MobileFaces } from './mobile-faces';
import styles from './mobile-home.module.css';
import { MobileLinePill } from './mobile-line';
import type { InstanceSummary } from '@miolo/contracts';

interface MobileHomeProps {
  instances: InstanceSummary[];
  onSpace: (instanceId: string) => void;
  onChat: (instanceId: string, botId: string) => void;
}

export function MobileHome({ instances, onSpace, onChat }: MobileHomeProps) {
  const spaces = instances.filter((instance) => instance.parts.length > 0);

  const loose = instances
    .filter((instance) => instance.parts.length === 0)
    .flatMap((instance) => instance.bots.filter((bot) => bot.on).map((bot) => ({ instance, bot })));

  const asking = instances.flatMap((instance) => instance.bots.filter((bot) => bot.on && bot.asking).map((bot) => ({ instance, bot })));
  const needing = spaces.filter((instance) => instance.state.level === 'needs-you');
  const calm = spaces.filter((instance) => instance.state.level !== 'needs-you');

  return (
    <div className={styles.home}>
      <header className={styles.top}>
        <h1>
          <img
            alt=""
            className={styles.logo}
            height={30}
            src="/icon-192.png"
            width={30}
          />
          Miolo
        </h1>
        <MobileLinePill />
      </header>
      {asking.length + needing.length > 0 ? (
        <>
          <h2 className={styles.section}><span>Needs you</span><span>{asking.length + needing.length}</span></h2>
          <div className={styles.stack}>
            {asking.map(({ instance, bot }) => (
              <button
                className={styles.card}
                key={`${instance.id}/${bot.id}`}
                type="button"
                onClick={() => onChat(instance.id, bot.id)}
              >
                <BotFace
                  body={bot.face.body}
                  color={bot.face.color}
                  mood="asking"
                  size={28}
                />
                <span className={styles.text}>
                  <strong>{bot.name}</strong>
                  <span className={styles.sub}>Waiting for your answer</span>
                </span>
                <span className={styles.dot} />
              </button>
            ))}
            {needing.map((instance) => (
              <button
                className={styles.card}
                key={instance.id}
                type="button"
                onClick={() => onSpace(instance.id)}
              >
                <span className={styles.text}>
                  <strong>{instance.label}</strong>
                  <span className={styles.sub}>{instance.state.reason}</span>
                </span>
                <MobileFaces bots={instance.bots.filter((bot) => bot.on)} />
                <span className={styles.dot} />
              </button>
            ))}
          </div>
        </>
      ) : null}
      {calm.length > 0 ? (
        <>
          <h2 className={styles.section}><span>Spaces</span></h2>
          <div className={styles.list}>
            {calm.map((instance) => (
              <button
                className={styles.row}
                key={instance.id}
                type="button"
                onClick={() => onSpace(instance.id)}
              >
                <span className={styles.text}>
                  <strong>{instance.label}</strong>
                  <span className={styles.sub}>{instance.state.reason || instance.module}</span>
                </span>
                <MobileFaces bots={instance.bots.filter((bot) => bot.on)} />
              </button>
            ))}
          </div>
        </>
      ) : null}
      {loose.length > 0 ? (
        <>
          <h2 className={styles.section}><span>Other bots</span></h2>
          <div className={styles.list}>
            {loose.map(({ instance, bot }) => (
              <button
                className={styles.row}
                key={`${instance.id}/${bot.id}`}
                type="button"
                onClick={() => onChat(instance.id, bot.id)}
              >
                <BotFace
                  body={bot.face.body}
                  color={bot.face.color}
                  mood={chatBotMood(bot)}
                  size={24}
                />
                <span className={styles.text}><strong>{bot.name}</strong></span>
              </button>
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}
