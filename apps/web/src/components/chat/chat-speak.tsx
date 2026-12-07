import { Tooltip } from '@miolo/ui';
import { LoaderCircle, Square, Volume2 } from 'lucide-react';
import { useVoiceSpeak } from '../../hooks/use-voice-speak';
import voice from './chat-voice.module.css';
import styles from './chat.module.css';

interface ChatSpeakProps {
  id: string;
  text: string;
  voiceId: string | null;
}

export function ChatSpeak({ id, text, voiceId }: ChatSpeakProps) {
  const { key, phase, failure, speak, stop } = useVoiceSpeak();
  const isMine = key === id;
  const reason = failure?.key === id ? failure.reason : null;
  const hint = isMine ? 'Stop reading' : 'Read aloud';

  return (
    <>
      <Tooltip content={reason ?? hint} side="top">
        <button
          aria-label={isMine ? 'Stop reading' : 'Read aloud'}
          aria-pressed={isMine}
          className={styles.action}
          data-failed={reason ? true : undefined}
          type="button"
          onClick={() => (isMine ? stop() : speak(id, text, voiceId))}
        >
          {isMine && phase === 'loading' ? <LoaderCircle className={voice.spin} size={13} /> : null}
          {isMine && phase === 'playing' ? <Square fill="currentColor" size={10} /> : null}
          {isMine ? null : <Volume2 size={13} />}
        </button>
      </Tooltip>
      {reason ? <span className={voice.speakFailure}>{reason}</span> : null}
    </>
  );
}
