import styles from './chat.module.css';
import type { BotTalk } from '@miolo/contracts';

interface ChatTalkBarProps {
  botName: string;
  isRaised: boolean;
  talk: BotTalk | undefined;
}

export function ChatTalkBar({ botName, isRaised, talk }: ChatTalkBarProps) {
  if (!talk) {
    return null;
  }

  return (
    <button
      className={styles.latest}
      data-raised={isRaised || undefined}
      type="button"
      onClick={() => document.querySelector(`[data-talk="${CSS.escape(talk.deliveryId)}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })}
    ><span><strong>{talk.from.name}</strong> is talking with {botName} · <u>Open</u></span></button>
  );
}
