import { BotFace } from '@miolo/ui';
import { chatBotMood } from '../chat/chat.utils';
import styles from './mobile-faces.module.css';
import type { BotSummary } from '@miolo/contracts';

interface MobileFacesProps {
  bots: BotSummary[];
}

export function MobileFaces({ bots }: MobileFacesProps) {
  return (
    <span className={styles.faces}>
      {bots.map((bot) => (
        <BotFace
          body={bot.face.body}
          color={bot.face.color}
          key={bot.id}
          mood={chatBotMood(bot)}
          size={20}
        />
      ))}
    </span>
  );
}
