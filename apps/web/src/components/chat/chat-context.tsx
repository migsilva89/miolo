import { Tooltip } from '@miolo/ui';
import styles from './chat-context.module.css';
import { chatContextLabel, chatContextLevel, chatContextShare } from './chat.utils';
import type { BotChat } from '@miolo/contracts';

const CHAT_CONTEXT_RADIUS = 9;

const CHAT_CONTEXT_LENGTH = 2 * Math.PI * CHAT_CONTEXT_RADIUS;

interface ChatContextProps {
  context: BotChat['context'];
  isDisabled: boolean;
  onCompact: () => void;
}

export function ChatContext({ context, isDisabled, onCompact }: ChatContextProps) {
  if (!context) {
    return null;
  }

  const share = chatContextShare(context);
  const level = chatContextLevel(share);
  const label = chatContextLabel(context);

  return (
    <Tooltip content={`${label} · click to compact`} side="top">
      <button
        aria-label={`Context ${label}. Compact`}
        className={styles.meter}
        data-level={level}
        disabled={isDisabled}
        type="button"
        onClick={onCompact}
      >
        <svg
          aria-hidden="true"
          height="22"
          viewBox="0 0 22 22"
          width="22"
        >
          <circle
            className={styles.track}
            cx="11"
            cy="11"
            fill="none"
            r={CHAT_CONTEXT_RADIUS}
            strokeWidth="2.5"
          />
          <circle
            className={styles.fill}
            cx="11"
            cy="11"
            fill="none"
            r={CHAT_CONTEXT_RADIUS}
            strokeDasharray={CHAT_CONTEXT_LENGTH}
            strokeDashoffset={CHAT_CONTEXT_LENGTH * (1 - share)}
            strokeWidth="2.5"
            transform="rotate(-90 11 11)"
          />
        </svg>
      </button>
    </Tooltip>
  );
}
