import { Button } from '@miolo/ui';
import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import styles from './panel-chat.module.css';
import type { BotQuestion } from '@miolo/contracts';

interface PanelQuestionProps {
  question: BotQuestion;
  onAnswer: (choices: string[], other: string | null) => void;
}

export function PanelQuestion({ question, onAnswer }: PanelQuestionProps) {
  const [selected, setSelected] = useState<string[]>([]);
  const [other, setOther] = useState<string | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const written = other?.trim() ? other.trim() : null;

  const choose = (choice: string) => {
    if (!question.isMultiSelect) {
      onAnswer([choice], null);
      return;
    }

    setSelected((current) => current.includes(choice) ? current.filter((value) => value !== choice) : [...current, choice]);
  };

  const send = () => {
    if (selected.length > 0 || written) {
      onAnswer(selected, written);
    }
  };

  return (
    <div className={styles.question}>
      <p className={styles.questionText}>{question.text}</p>
      <div className={styles.questionActions}>
        {question.choices.map((choice) => (
          <button
            aria-pressed={question.isMultiSelect ? selected.includes(choice) : undefined}
            className={styles.choice}
            key={choice}
            type="button"
            onClick={() => choose(choice)}
          >{choice}</button>
        ))}
        {other === null ? (
          <button
            data-other
            className={styles.choice}
            type="button"
            onClick={() => {
              flushSync(() => setOther(''));
              field.current?.focus();
            }}
          >Other…</button>
        ) : null}
      </div>
      {other === null ? null : (
        <textarea
          aria-label="Your own answer"
          className={styles.other}
          placeholder="Write your own answer"
          ref={field}
          rows={1}
          value={other}
          onChange={(event) => {
            const box = event.currentTarget;

            box.style.height = 'auto';
            box.style.height = `${box.scrollHeight + 2}px`;
            setOther(box.value);
          }}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) {
              return;
            }

            event.preventDefault();
            send();
          }}
        />
      )}
      {question.isMultiSelect || other !== null ? (
        <div className={styles.questionActions}>
          <Button
            disabled={selected.length === 0 && !written}
            size="sm"
            onClick={send}
          >Answer</Button>
        </div>
      ) : null}
    </div>
  );
}
