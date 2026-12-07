import { Button } from '@miolo/ui';
import { useState } from 'react';
import styles from './panel-chat.module.css';
import type { BotQuestion } from '@miolo/contracts';

interface PanelSecretProps {
  question: BotQuestion;
  onAnswer: (value: string | null, scope: 'space' | 'bot') => Promise<void>;
}

export function PanelSecret({ question, onAnswer }: PanelSecretProps) {
  const [value, setValue] = useState('');
  const hosts = question.secret?.hosts.join(', ') ?? '';

  return (
    <div className={styles.question}>
      <p className={styles.questionText}>{question.text}, sent only to {hosts}. The bot never sees it.</p>
      <input
        aria-label={question.text}
        autoComplete="off"
        className={styles.secret}
        type="password"
        value={value}
        onChange={(event) => setValue(event.target.value)}
      />
      <div className={styles.questionActions}>
        <Button
          disabled={value.length === 0}
          size="sm"
          onClick={() => void onAnswer(value, 'space')}
        >Save for this space</Button>
        <Button
          disabled={value.length === 0}
          size="sm"
          variant="secondary"
          onClick={() => void onAnswer(value, 'bot')}
        >Only for this bot</Button>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => void onAnswer(null, 'bot')}
        >Skip</Button>
      </div>
    </div>
  );
}
