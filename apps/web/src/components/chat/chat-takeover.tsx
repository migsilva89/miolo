import { Button } from '@miolo/ui';
import { Globe } from 'lucide-react';
import { useState } from 'react';
import { useBrowserLogin } from '../../hooks/use-browser-login';
import { browserLoginName, browserLoginTell } from '../browser/browser-login.utils';
import { browserTagId } from '../browser/browser-tag.utils';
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
  const saved = useBrowserLogin(takeover?.tab ?? null);
  const [isSigning, setIsSigning] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const signIn = async (user: string) => {
    const webviewId = saved ? browserTagId(saved.tag) : null;

    if (webviewId === null) {
      return;
    }

    setProblem(null);
    setIsSigning(true);

    const answer = await browserLoginTell({
      do: 'fill',
      webviewId,
      user,
      isSent: true,
    });

    setIsSigning(false);

    if (answer === null) {
      onContinue();
    } else {
      setProblem('The site did not let you in. Open the browser and finish there.');
    }
  };

  return (
    <div className={panel.question}>
      <p className={styles.host}><Globe size={13} /><span className={styles.hostName}>{takeover ? takeover.host : 'The browser'}</span> needs you</p>
      <p className={panel.questionText}>{question.text}</p>
      <p className={styles.hint}>{isSigning ? 'Signing you in…' : 'No bot touches this tab until you press Continue.'}</p>
      {problem ? <p className={styles.problem} role="alert">{problem}</p> : null}
      <div className={panel.questionActions}>
        {takeover && onOpen ? (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => onOpen(takeover.tab)}
          >Open browser</Button>
        ) : null}
        {saved?.login?.kind === 'fill' ? saved.login.users.map((user) => (
          <Button
            disabled={isSigning}
            key={user}
            size="sm"
            title="Miolo fills in the password. The bot never sees it."
            onClick={() => void signIn(user)}
          >Sign in as {browserLoginName(user)}</Button>
        )) : null}
        <Button
          disabled={isSigning}
          size="sm"
          variant={saved ? 'secondary' : undefined}
          onClick={onContinue}
        >Continue</Button>
      </div>
    </div>
  );
}
