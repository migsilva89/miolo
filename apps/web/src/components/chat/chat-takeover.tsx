import { Button } from '@miolo/ui';
import { Globe } from 'lucide-react';
import panel from '../panel/panel-chat.module.css';
import styles from './chat-takeover.module.css';
import type { BotQuestion } from '@miolo/contracts';

interface ChatTakeoverProps {
  question: BotQuestion;
  onContinue: () => void;
  onOpen?: (tabId: string) => void;
}

export function ChatTakeover({ question, onContinue, onOpen }: ChatTakeoverProps) {
  const takeover = question.takeover ?? null;

  return (
    <div className={panel.question}>
      <p className={styles.host}><Globe size={13} /><span className={styles.hostName}>{takeover ? takeover.host : 'The browser'}</span> needs you</p>
      <p className={panel.questionText}>{question.text}</p>
      <p className={styles.hint}>No bot touches this tab until you press Continue.</p>
      <div className={panel.questionActions}>
        {takeover && onOpen ? (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => onOpen(takeover.tab)}
          >Open browser</Button>
        ) : null}
        <Button size="sm" onClick={onContinue}>Continue</Button>
      </div>
    </div>
  );
}
