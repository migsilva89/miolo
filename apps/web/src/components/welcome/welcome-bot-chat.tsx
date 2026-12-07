import { BotFace } from '@miolo/ui';
import { useEffect, useRef } from 'react';
import { useBotChat } from '../../hooks/use-bot-chat';
import { ChatMarkdown } from '../chat/chat-markdown';
import styles from './welcome-bot.module.css';
import type { BotFace as BotFaceValue } from '@miolo/contracts';

interface WelcomeBotChatProps {
  instanceId: string;
  botId: string;
  name: string;
  face: BotFaceValue;
  spaceName: string;
  onChoose: (questionId: number, choice: string) => void;
}

export function WelcomeBotChat({ instanceId, botId, name, face, spaceName, onChoose }: WelcomeBotChatProps) {
  const { chat, failure } = useBotChat(instanceId, botId, undefined);
  const messages = chat?.messages ?? [];
  const question = chat?.question?.kind === 'question' ? chat.question : null;
  const isWorking = (!chat || chat.busy) && !question;
  const listRef = useRef<HTMLDivElement>(null);
  const shown = `${messages.length}/${chat?.writing?.length ?? 0}/${question?.id ?? ''}`;

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [shown]);

  return (
    <div className={styles.chat}>
      <div className={styles.bar}>
        <BotFace
          body={face.body}
          color={face.color}
          mood={isWorking ? 'thinking' : 'resting'}
          size={22}
        />
        <span>{name}</span>
        <span className={styles.barState}>{isWorking ? 'waking up…' : 'online'}</span>
      </div>
      <div className={styles.messages} ref={listRef}>
        {messages.map((message) => {
          const text = message.parts.map((part) => (part.type === 'text' || part.type === 'failure' ? part.text : '')).join('').trim();

          return text ? (
            <div
              className={styles.message}
              data-me={message.role === 'user' || undefined}
              key={message.id}
            >
              <ChatMarkdown text={text} />
            </div>
          ) : null;
        })}
        {chat?.writing ? <div className={styles.message}><ChatMarkdown text={chat.writing} /></div> : null}
        {isWorking && !chat?.writing ? (
          <div className={styles.reading}>
            <span className={styles.spin} />
            {name} is reading your {spaceName} for the first time…
          </div>
        ) : null}
        {question ? (
          <>
            <div className={styles.message}><ChatMarkdown text={question.text} /></div>
            <div className={styles.chips}>
              {question.choices.map((choice) => (
                <button
                  className={styles.chip}
                  key={choice}
                  type="button"
                  onClick={() => onChoose(question.id, choice)}
                >{choice}</button>
              ))}
            </div>
          </>
        ) : null}
        {failure ? <p className={styles.error}>{failure}</p> : null}
      </div>
    </div>
  );
}
