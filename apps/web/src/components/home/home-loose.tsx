import { BOT_NO_SPACE } from '@miolo/contracts';
import { BotFace, COLOR_BY_ID } from '@miolo/ui';
import { ChatUnread } from '../chat/chat-unread';
import { HomeBubble } from './home-bubble';
import faceStyles from './home-faces.module.css';
import styles from './home-loose.module.css';
import type { HomeBotBubble } from '../../types/home.types';
import type { BotSummary } from '@miolo/contracts';
import type { BotFaceMood } from '@miolo/ui';
import type { CSSProperties } from 'react';

interface HomeLooseProps {
  bot: BotSummary;
  bubble: HomeBotBubble | undefined;
  onOpen: (anchor: HTMLElement) => void;
}

export function HomeLoose({ bot, bubble, onOpen }: HomeLooseProps) {
  let mood: BotFaceMood = bot.busy ? 'thinking' : 'resting';

  if (!bot.on) {
    mood = 'asleep';
  } else if (bot.asking) {
    mood = 'asking';
  }

  const colour = COLOR_BY_ID.get(bot.face.color)?.hex;

  return (
    <button
      aria-label={`${bot.name}${bot.asking ? ', asking you' : ''}`}
      className={styles.loose}
      data-asking={bot.asking || undefined}
      type="button"
      onClick={(event) => onOpen(event.currentTarget)}
    >
      <span
        data-ring
        className={styles.ring}
        // SAFETY: React passes the custom property --face through style; CSSProperties only lacks its name.
        style={{ '--face': colour } as CSSProperties}
      >
        <BotFace
          body={bot.face.body}
          color={bot.face.color}
          mood={mood}
          size={44}
        />
        <ChatUnread
          bot={bot}
          className={faceStyles.unread}
          instanceId={BOT_NO_SPACE}
        />
        <HomeBubble
          bubble={bubble}
          colour={colour}
          names={[bot.name]}
        />
      </span>
      <span className={styles.name}>{bot.name}</span>
    </button>
  );
}
