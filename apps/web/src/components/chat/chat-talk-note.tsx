import { BotFace } from '@miolo/ui';
import styles from './chat-talk.module.css';
import type { BotSummary } from '@miolo/contracts';

const CHAT_TALK_NOTE_ASKED = 90;

interface ChatTalkNoteHeadProps {
  other: BotSummary | undefined;
  otherName: string;
  self: BotSummary | undefined;
  selfName: string;
  asked: string;
  isAnswered: boolean;
  at: number;
}

export function ChatTalkNoteHead({ other, otherName, self, selfName, asked, isAnswered, at }: ChatTalkNoteHeadProps) {
  const line = asked.replaceAll(/\s+/gu, ' ').trim();
  const time = new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  return (
    <>
      <span className={styles.pair}>
        {[other, self].map((bot, index) => (bot ? (
          <BotFace
            body={bot.face.body}
            color={bot.face.color}
            // oxlint-disable-next-line react/no-array-index-key -- the pair is always asker then answerer.
            key={index}
            mood="resting"
            size={16}
          />
        ) : null))}
      </span>
      <span className={styles.summary}>
        <strong>{otherName}</strong> asked «{line.length > CHAT_TALK_NOTE_ASKED ? `${line.slice(0, CHAT_TALK_NOTE_ASKED).trimEnd()}…` : line}»
      </span>
      <span className={styles.when}>{isAnswered ? `${selfName} answered` : 'No answer'} · {time}</span>
    </>
  );
}
