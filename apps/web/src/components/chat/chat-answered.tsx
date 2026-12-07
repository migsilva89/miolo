import { BOT_QUESTION_ANSWER } from '@miolo/contracts';
import { ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { chatQuestionInput } from '../../types/chat.types';
import { ChatMarkdown } from './chat-markdown';
import styles from './chat.module.css';
import type { BotToolCall } from '@miolo/contracts';

const CHAT_ANSWERED_QUESTION_MAX = 160;

interface ChatAnsweredProps {
  tool: BotToolCall;
  botName: string;
}

export function ChatAnswered({ tool, botName }: ChatAnsweredProps) {
  const [isOpen, setIsOpen] = useState(false);

  if (tool.name !== 'bot_question' || tool.status !== 'done' || tool.output === null) {
    return null;
  }

  const answer = tool.output.split('\n').flatMap((line) => {
    if (line.startsWith(BOT_QUESTION_ANSWER.chose)) {
      return [line.slice(BOT_QUESTION_ANSWER.chose.length)];
    }

    return line.startsWith(BOT_QUESTION_ANSWER.wrote) ? [line.slice(BOT_QUESTION_ANSWER.wrote.length).replace(/^"|"$/gu, '')] : [];
  }).join('\n');

  if (!answer) {
    return null;
  }

  let question: { text: string; choices: string[] } | null = null;

  try {
    const parsed = chatQuestionInput.safeParse(JSON.parse(tool.input));

    question = parsed.success ? parsed.data : null;
  } catch {
    question = null;
  }

  const asked = question?.text.split('\n').map((line) => line.trim()).filter(Boolean).at(-1) ?? '';

  return (
    <div className={styles.answered}>
      {question && asked ? (
        <button
          aria-expanded={isOpen}
          className={styles.answeredAsk}
          type="button"
          onClick={() => setIsOpen(!isOpen)}
        >
          <ChevronRight
            aria-hidden
            className={styles.answeredIcon}
            data-open={isOpen || undefined}
            size={12}
          />
          {botName} asked: <span>{asked.length > CHAT_ANSWERED_QUESTION_MAX ? `${asked.slice(0, CHAT_ANSWERED_QUESTION_MAX - 1)}…` : asked}</span>
        </button>
      ) : null}
      {question && isOpen ? (
        <div className={styles.answeredQuestion}>
          <ChatMarkdown text={question.text} />
          {question.choices.length > 0 ? (
            <ul className={styles.answeredChoices}>
              {question.choices.map((choice) => <li key={choice}>{choice}</li>)}
            </ul>
          ) : null}
        </div>
      ) : null}
      <div className={styles.message} data-role="user">
        <span className={styles.answeredLabel}>Your answer</span>
        {answer}
      </div>
    </div>
  );
}
