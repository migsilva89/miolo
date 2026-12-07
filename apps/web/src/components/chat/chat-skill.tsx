import { Sparkles } from 'lucide-react';
import { useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import styles from './chat-skill.module.css';
import type { BotChat, BotLearnSkillInput } from '@miolo/contracts';

interface ChatSkillProps {
  instanceId: string;
  botId: string;
  botName: string;
  chat: BotChat | null;
  isCompact: boolean;
}

export function ChatSkill({ instanceId, botId, botName, chat, isCompact }: ChatSkillProps) {
  const [isSending, setIsSending] = useState(false);
  const note = isCompact ? null : chat?.skillNote ?? null;

  if (!note) {
    return null;
  }

  const act = (action: BotLearnSkillInput['action']) => {
    setIsSending(true);
    void rpc.bots.learnSkill({
      instanceId,
      botId,
      action,
      slug: note.slug,
    }).catch(() => undefined).finally(() => setIsSending(false));
  };

  const isWriting = note.state === 'writing';
  const isSaved = note.state === 'saved';
  const saveLabel = note.action === 'update' ? 'Update the skill' : 'Save as a skill';
  const retryLabel = note.state === 'failed' ? 'Try again' : saveLabel;
  const title = isSaved ? `${note.action === 'update' ? 'Updated' : 'Saved'} the skill` : `${botName} learned something`;

  return (
    <section aria-label="Skill" className={styles.card}>
      <span className={styles.head}><Sparkles size={13} />{title} · <strong>{note.name}</strong></span>
      <p className={styles.lesson}>{note.lesson}</p>
      {note.failure ? <p className={styles.failure}>{note.failure}</p> : null}
      <span className={styles.actions}>
        {isSaved ? (
          <>
            <button
              className={styles.button}
              disabled={isSending}
              type="button"
              onClick={() => act('undo')}
            >Undo</button>
            <button
              className={styles.button}
              disabled={isSending}
              type="button"
              onClick={() => act('close')}
            >OK</button>
          </>
        ) : (
          <>
            <button
              className={`${styles.button} ${styles.primary}`}
              disabled={isSending || isWriting}
              type="button"
              onClick={() => act('save')}
            >{isWriting ? 'Writing the skill…' : retryLabel}</button>
            <button
              className={styles.button}
              disabled={isSending || isWriting}
              type="button"
              onClick={() => act('dismiss')}
            >Not now</button>
          </>
        )}
      </span>
    </section>
  );
}
