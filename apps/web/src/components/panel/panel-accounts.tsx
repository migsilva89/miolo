import { useEffect, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import { AccountConnect } from '../account/account-connect';
import { AccountLogo } from '../account/account-logo';
import account from '../account/account.module.css';
import styles from './panel-choices.module.css';
import type { AccountConnector, AccountSummary } from '@miolo/contracts';

interface PanelAccountsProps {
  title: string;
  description: string | undefined;
  connectorId: string;
  scopes: string[];
  chosen: string[];
  onChange: (chosen: string[]) => void;
}

export function PanelAccounts({ title, description, connectorId, scopes, chosen, onChange }: PanelAccountsProps) {
  const [connector, setConnector] = useState<AccountConnector | null>(null);
  const [known, setKnown] = useState<AccountSummary[]>([]);
  const [isAdding, setIsAdding] = useState(false);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    void rpc.accounts.list().then((list) => setKnown(list.filter((item) => item.connector === connectorId)));
  }, [connectorId, version]);

  useEffect(() => {
    void rpc.accounts.connectors().then((list) => setConnector(list.find((candidate) => candidate.id === connectorId) ?? null));
  }, [connectorId]);

  return (
    <div className={styles.root}>
      <div className={styles.head}>
        <span className={styles.title}>{title}</span>
        <span className={styles.count}>{known.filter((item) => chosen.includes(item.id)).length} chosen</span>
      </div>
      {description ? <span className={styles.note}>{description}</span> : null}
      <div className={account.list}>
        {known.map((item) => (
          <label className={account.pick} key={item.id}>
            <input
              checked={chosen.includes(item.id)}
              type="checkbox"
              onChange={(event) => onChange(event.target.checked ? [...chosen, item.id] : chosen.filter((id) => id !== item.id))}
            />
            {connector ? <AccountLogo icon={connector.icon} /> : null}
            {item.account}
            {item.state === 'ok' ? null : <span>{item.reason}</span>}
          </label>
        ))}
      </div>
      {connector && isAdding ? (
        <AccountConnect
          connector={connector}
          scopes={scopes}
          onConnected={(id) => {
            setIsAdding(false);
            onChange([...new Set([...chosen, id])]);
            setVersion((current) => current + 1);
          }}
        />
      ) : (
        <button
          className={`${account.link} ${account.add}`}
          type="button"
          onClick={() => setIsAdding(true)}
        >Add account</button>
      )}
    </div>
  );
}
