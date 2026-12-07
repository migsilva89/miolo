import { Button } from '@miolo/ui';
import { useEffect, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import { AccountConnect } from '../account/account-connect';
import account from '../account/account.module.css';
import styles from '../panel/panel-chat.module.css';
import type { AccountConnector, AccountSummary, BotQuestion } from '@miolo/contracts';

interface ChatAccountProps {
  question: BotQuestion;
  onAnswer: (accountId: string | null) => Promise<void>;
}

export function ChatAccount({ question, onAnswer }: ChatAccountProps) {
  const [connector, setConnector] = useState<AccountConnector | null>(null);
  const [known, setKnown] = useState<AccountSummary[]>([]);
  const asked = question.account;

  useEffect(() => {
    void rpc.accounts.connectors().then((list) => setConnector(list.find((candidate) => candidate.id === asked?.connector) ?? null));
    void rpc.accounts.list().then((list) => setKnown(list.filter((item) => item.connector === asked?.connector && item.state === 'ok')));
  }, [asked?.connector]);

  return (
    <div className={styles.question}>
      <p className={styles.questionText}>{question.text.replace(/[\s.]+$/u, '')}. The bot never sees a password or a sign-in, only the account&apos;s address.</p>
      {known.length > 0 ? (
        <div className={account.chooser}>
          {known.map((item) => (
            <Button
              key={item.id}
              size="sm"
              variant="secondary"
              onClick={() => void onAnswer(item.id)}
            >Use {item.account}</Button>
          ))}
        </div>
      ) : null}
      {connector ? (
        <AccountConnect
          connector={connector}
          scopes={asked?.scopes ?? []}
          onConnected={(id) => void onAnswer(id)}
        />
      ) : null}
      <div className={styles.questionActions}>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => void onAnswer(null)}
        >Skip</Button>
      </div>
    </div>
  );
}
