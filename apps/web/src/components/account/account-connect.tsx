import { Button } from '@miolo/ui';
import { useEffect, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import { settingsFailure } from '../../types/settings.types';
import { AccountLogo } from './account-logo';
import { AccountPassword } from './account-password';
import { ACCOUNT_POLL_MS } from './account.constants';
import styles from './account.module.css';
import type { AccountConnector, AccountSession } from '@miolo/contracts';

interface AccountConnectProps {
  connector: AccountConnector;
  scopes?: string[];
  onConnected: (accountId: string) => void;
}

export function AccountConnect({ connector, scopes, onConnected }: AccountConnectProps) {
  const [session, setSession] = useState<AccountSession | null>(null);
  const [isTyping, setIsTyping] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const oauth = connector.ways.find((way) => way.kind === 'oauth' && (scopes ?? []).every((scope) => way.scopes.includes(scope)));
  const password = connector.ways.find((way) => way.kind === 'app-password' && (scopes ?? []).every((scope) => way.scopes.includes(scope)));
  const isPending = session?.status === 'pending';

  const sessionId = isPending ? session.id : null;

  useEffect(() => {
    if (!sessionId) {
      return undefined;
    }

    const accountPoll = async () => {
      const next = await rpc.accounts.session({ id: sessionId }).catch(() => null);

      if (!next) {
        return;
      }

      setSession(next);

      if (next.status === 'done' && next.accountId) {
        onConnected(next.accountId);
      }
    };

    const timer = setInterval(() => void accountPoll(), ACCOUNT_POLL_MS);

    return () => clearInterval(timer);
  }, [sessionId, onConnected]);

  const start = async () => {
    setProblem(null);

    try {
      setSession(await rpc.accounts.start({ connector: connector.id, scopes: scopes ?? (oauth?.kind === 'oauth' ? oauth.scopes : []) }));
    } catch (error) {
      const fields = settingsFailure.safeParse(error);

      setProblem(fields.success ? Object.values(fields.data.data.fields).map((item) => item.message).join(' ') : String(error));
    }
  };

  if (isTyping && password?.kind === 'app-password') {
    return (
      <AccountPassword
        connector={connector}
        help={password.help}
        hint={password.hint}
        onCancel={() => setIsTyping(false)}
        onConnected={onConnected}
      />
    );
  }

  if (isPending) {
    return (
      <div className={styles.waiting}>
        <p className={styles.status}>Finish signing in on the {connector.name} page that opened in your browser.</p>
        <div className={styles.actions}>
          <button
            className={styles.link}
            type="button"
            onClick={() => void rpc.system.openUrl({ url: session.url })}
          >Open the page again</button>
          <button
            className={styles.link}
            type="button"
            onClick={() => void rpc.accounts.cancel({ id: session.id }).then(() => setSession(null))}
          >Cancel</button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.connect}>
      {!oauth && !password ? <p className={styles.status}>{connector.name} cannot be connected for this in this copy of Miolo.</p> : null}
      <div className={styles.ways}>
        {oauth ? (
          <Button
            size="sm"
            onClick={() => void start()}
          >
            <AccountLogo icon={connector.icon} />
            Sign in with {connector.name}
          </Button>
        ) : null}
        {password?.kind === 'app-password' ? (
          <Button
            size="sm"
            variant={oauth ? 'secondary' : 'primary'}
            onClick={() => setIsTyping(true)}
          >
            {oauth ? null : <AccountLogo icon={connector.icon} />}
            Use a {password.label}
          </Button>
        ) : null}
      </div>
      {session && session.status !== 'done' && session.reason ? <p className={styles.error}>{session.reason}</p> : null}
      {problem ? <p className={styles.error}>{problem}</p> : null}
    </div>
  );
}
