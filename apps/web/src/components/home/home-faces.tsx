import { BotFace, COLOR_BY_ID, Tooltip } from '@miolo/ui';
import { ChatUnread } from '../chat/chat-unread';
import { HomeBubble } from './home-bubble';
import styles from './home-faces.module.css';
import type { HomeBotBubble } from '../../types/home.types';
import type { BotSummary, InstanceSummary } from '@miolo/contracts';
import type { BotFaceMood } from '@miolo/ui';
import type { CSSProperties, RefObject } from 'react';

interface HomeFacesProps {
  instance: InstanceSummary;
  faces: RefObject<Map<string, HTMLButtonElement>>;
  bubbleOf: (instanceId: string, bot: BotSummary) => HomeBotBubble | undefined;
  onOpen: (instanceId: string, botId: string, anchor: HTMLElement) => void;
}

export function HomeFaces({ instance, faces, bubbleOf, onOpen }: HomeFacesProps) {
  const homeFaceMood = (bot: BotSummary): BotFaceMood => {
    if (bot.asking) {
      return 'asking';
    }

    return bot.busy ? 'thinking' : 'resting';
  };

  const awake = instance.bots.filter((bot) => bot.on);

  if (awake.length === 0) {
    return null;
  }

  const asking = awake.filter((bot) => bubbleOf(instance.id, bot)?.kind === 'ask');
  const speaker = asking.at(0) ?? awake.find((bot) => bubbleOf(instance.id, bot));

  return (
    <div className={styles.faces}>
      {awake.map((bot) => {
        const bubble = bot === speaker ? bubbleOf(instance.id, bot) : undefined;

        const face = (
          <button
            aria-label={`${bot.name}${bot.asking ? ', asking you' : ''}${bot.busy && !bot.asking ? ', writing' : ''}`}
            className={styles.face}
            key={bot.id}
            ref={(node) => {
              if (node) {
                faces.current.set(`${instance.id}/${bot.id}`, node);
              } else {
                faces.current.delete(`${instance.id}/${bot.id}`);
              }
            }}
            // SAFETY: React passes the custom property --face through style; CSSProperties only lacks its name.
            style={{ '--face': COLOR_BY_ID.get(bot.face.color)?.hex } as CSSProperties}
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onOpen(instance.id, bot.id, event.currentTarget.closest<HTMLElement>('[data-slot]') ?? event.currentTarget);
            }}
          >
            <BotFace
              body={bot.face.body}
              color={bot.face.color}
              mood={homeFaceMood(bot)}
              size={38}
            />
            <ChatUnread
              bot={bot}
              className={styles.unread}
              instanceId={instance.id}
            />
            <HomeBubble
              bubble={bubble}
              colour={COLOR_BY_ID.get(bot.face.color)?.hex}
              names={bubble?.kind === 'ask' ? asking.map((each) => each.name) : [bot.name]}
            />
          </button>
        );

        return speaker ? face : <Tooltip content={bot.name} key={bot.id}>{face}</Tooltip>;
      })}
    </div>
  );
}
