import { Button } from '@miolo/ui';
import { useEffect, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import { AccountConnect } from '../account/account-connect';
import { AccountLogo } from '../account/account-logo';
import styles from '../dialog/dialog.module.css';
import type { AccountConnector, AccountSummary } from '@miolo/contracts';

export function SettingsAccounts() {
  const [accounts, setAccounts] = useState<AccountSummary[]>([]);
  const [connectors, setConnectors] = useState<AccountConnector[]>([]);
  const [adding, setAdding] = useState<AccountConnector | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    void rpc.accounts.list().then(setAccounts);
  }, [version]);

  useEffect(() => {
    void rpc.accounts.connectors().then(setConnectors);
  }, []);

  const remove = async (id: string) => {
    await rpc.accounts.remove({ id });
    setVersion((current) => current + 1);
  };

  const signIns = connectors.filter((connector) => connector.ways.some((way) => way.kind !== 'mcp'));

  return (
    <>
      <div className={styles.rows}>
        {accounts.map((account) => (
          <div className={styles.rowItem} key={account.id}>
            <AccountLogo icon={connectors.find((connector) => connector.id === account.connector)?.icon ?? ''} />
            <span className={styles.rowText}>
              {account.account}
              <span>{[account.connectorName, account.way === 'app-password' ? 'app password' : 'signed in', account.scopes.join(', '), account.reason].filter(Boolean).join(' · ')}</span>
            </span>
            <span className={styles.dot} data-level={account.state === 'ok' ? 'calm' : 'needs-you'} />
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void remove(account.id)}
            >Remove</Button>
          </div>
        ))}
      </div>
      {accounts.length === 0 ? <p className={styles.text}>No accounts yet. Spaces ask for one when they need it, or connect one here.</p> : null}
      <div className={styles.inline}>
        {signIns.map((connector) => (
          <Button
            key={connector.id}
            size="sm"
            variant={adding?.id === connector.id ? 'primary' : 'secondary'}
            onClick={() => setAdding(adding?.id === connector.id ? null : connector)}
          >
            <AccountLogo icon={connector.icon} />
            {connector.name}
          </Button>
        ))}
      </div>
      {adding ? (
        <AccountConnect
          connector={adding}
          key={adding.id}
          onConnected={() => {
            setAdding(null);
            setVersion((current) => current + 1);
          }}
        />
      ) : null}
    </>
  );
}
