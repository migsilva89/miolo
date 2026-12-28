import { Button, Input } from '@miolo/ui';
import { useEffect, useRef, useState } from 'react';
import styles from './dialog.module.css';
import type { ProviderSession } from '@miolo/contracts';

interface DialogAiSessionProps {
  session: ProviderSession;
  onReply: (promptId: string, answer: string) => void;
  onCancel: () => void;
}

export function DialogAiSession({ session, onReply, onCancel }: DialogAiSessionProps) {
  const [answer, setAnswer] = useState('');
  const panel = useRef<HTMLDivElement>(null);
  const { prompt } = session;

  useEffect(() => {
    panel.current?.scrollIntoView({ block: 'nearest' });
  }, [prompt?.id]);

  return (
    <div className={styles.session} ref={panel}>
      {session.events.map((event) => (
        <span key={JSON.stringify(event)}>
          {event.type === 'auth_url' ? (
            <a
              href={event.url}
              rel="noreferrer"
              target="_blank"
            >Finish signing in on the page that opened</a>
          ) : null}
          {event.type === 'device_code' ? `Enter ${event.userCode} at ${event.verificationUri}` : null}
          {event.type === 'info' || event.type === 'progress' ? event.message : null}
        </span>
      ))}
      {session.events.length === 0 && !prompt ? <span className={styles.text}>Waiting for the sign-in…</span> : null}
      {prompt?.type === 'select' ? (
        <>
          <span className={styles.text}>{prompt.message}</span>
          <span className={styles.inline}>
            {prompt.options.map((option) => (
              <Button
                key={option.id}
                size="sm"
                variant="secondary"
                onClick={() => onReply(prompt.id, option.id)}
              >{option.label}</Button>
            ))}
          </span>
        </>
      ) : null}
      {prompt && prompt.type !== 'select' ? (
        <form
          className={styles.inline}
          onSubmit={(event) => {
            event.preventDefault();
            setAnswer('');
            onReply(prompt.id, answer);
          }}
        >
          <Input
            label={prompt.message}
            placeholder={prompt.placeholder}
            type={prompt.type === 'secret' ? 'password' : 'text'}
            value={answer}
            onChange={(event) => setAnswer(event.target.value)}
          />
          <Button size="sm" type="submit">Continue</Button>
        </form>
      ) : null}
      <Button
        size="sm"
        variant="ghost"
        onClick={onCancel}
      >Cancel</Button>
    </div>
  );
}
