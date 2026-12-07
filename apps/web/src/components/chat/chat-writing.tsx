import { TextShimmer } from '@miolo/ui';
import { ChevronRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ChatMarkdown } from './chat-markdown';
import { chatTraceSeconds } from './chat-trace.utils';
import writing from './chat-writing.module.css';
import styles from './chat.module.css';
import { chatStep } from './chat.utils';
import type { BotChat } from '@miolo/contracts';

const CHAT_WRITING_SLOW_SECONDS = 20;

interface ChatWritingProps {
  chat: BotChat | null;
  revealed: string;
}

export function ChatWriting({ chat, revealed }: ChatWritingProps) {
  const step = chatStep(chat);
  const thinking = chat?.thinking ?? null;
  const label = step ? `Working · ${step}` : 'Thinking';
  const [clock, setClock] = useState({ label, seconds: 0 });
  const [isOpen, setIsOpen] = useState(false);

  if (clock.label !== label) {
    setClock({ label, seconds: 0 });
  }

  useEffect(() => {
    const timer = setInterval(() => setClock((current) => ({ ...current, seconds: current.seconds + 1 })), 1000);

    return () => clearInterval(timer);
  }, []);

  return (
    <div className={styles.turn} data-role="assistant">
      {revealed.length === 0 ? (
        <div className={writing.live}>
          <button
            aria-expanded={isOpen}
            className={writing.head}
            disabled={!thinking}
            type="button"
            onClick={() => setIsOpen((open) => !open)}
          >
            {thinking ? (
              <ChevronRight
                className={writing.chevron}
                data-open={isOpen || undefined}
                size={14}
              />
            ) : null}
            <TextShimmer className={styles.thinking}>{label}</TextShimmer>
            <span
              className={writing.clock}
              data-slow={clock.seconds > CHAT_WRITING_SLOW_SECONDS || undefined}
            >
              {chatTraceSeconds(clock.seconds * 1000)}
            </span>
          </button>
          {isOpen && thinking ? <p className={writing.thought}>{thinking}</p> : null}
        </div>
      ) : (
        <div className={styles.message} data-role="assistant">
          <ChatMarkdown text={revealed} />
        </div>
      )}
    </div>
  );
}
