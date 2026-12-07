import { Button } from '@miolo/ui';
import { useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import styles from './account.module.css';
import type { AccountConnector } from '@miolo/contracts';

interface AccountPasswordProps {
  connector: AccountConnector;
  help: string;
  hint: string;
  onConnected: (accountId: string) => void;
  onCancel: () => void;
}

export function AccountPassword({ connector, help, hint, onConnected, onCancel }: AccountPasswordProps) {
  const [account, setAccount] = useState('');
  const [secret, setSecret] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [isChecking, setIsChecking] = useState(false);

  const save = async () => {
    setIsChecking(true);
    setProblem(null);

    const answer = await rpc.accounts.password({
      connector: connector.id,
      account: account.trim(),
      secret,
    }).catch((error: unknown) => ({ accountId: null, problem: String(error) }));

    setIsChecking(false);

    if (answer.accountId) {
      onConnected(answer.accountId);

      return;
    }

    setProblem(answer.problem);
  };

  return (
    <form
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <ol className={styles.steps}>
        <li>
          <button
            className={styles.link}
            type="button"
            onClick={() => void rpc.system.openUrl({ url: help })}
          >Open the {connector.name} page</button>
        </li>
        <li>{hint}</li>
        <li>Paste it here with the account&apos;s address. Miolo checks it before keeping it.</li>
      </ol>
      <input
        aria-label="Address"
        autoComplete="off"
        className={styles.input}
        placeholder="you@example.com"
        type="email"
        value={account}
        onChange={(event) => setAccount(event.target.value)}
      />
      <input
        aria-label="App password"
        autoComplete="off"
        className={styles.input}
        placeholder="abcd efgh ijkl mnop"
        type="password"
        value={secret}
        onChange={(event) => setSecret(event.target.value)}
      />
      {problem ? <p className={styles.error}>{problem}</p> : null}
      <div className={styles.actions}>
        <Button
          disabled={isChecking || account.trim() === '' || secret.trim() === ''}
          size="sm"
          type="submit"
        >{isChecking ? 'Checking…' : 'Connect'}</Button>
        <Button
          size="sm"
          type="button"
          variant="secondary"
          onClick={onCancel}
        >Cancel</Button>
      </div>
    </form>
  );
}
