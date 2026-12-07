import { ChevronRight } from 'lucide-react';
import { ChatMarkdown } from './chat-markdown';
import styles from './chat.module.css';

interface ChatNoticeProps {
  label: string;
  text: string;
}

export function ChatNotice({ label, text }: ChatNoticeProps) {
  return (
    <details className={styles.notice}>
      <summary className={styles.noticeHead}>
        <ChevronRight
          aria-hidden
          className={styles.noticeIcon}
          size={13}
        />
        {label}
      </summary>
      <div className={styles.noticeBody}>
        <ChatMarkdown text={text} />
      </div>
    </details>
  );
}
