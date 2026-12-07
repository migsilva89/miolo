import { ProviderLogo } from '@miolo/ui';
import { useState } from 'react';
import { chatContextLevel } from '../chat/chat.utils';
import styles from './home-limits-panel.module.css';
import { homeLimitsLeft, homeLimitsRows, homeLimitsTop } from './home-limits.utils';
import type { ProviderLimits } from '@miolo/contracts';

interface HomeLimitsPanelProps {
  accounts: ProviderLimits[];
  chosen: ProviderLimits;
}

export function HomeLimitsPanel({ accounts, chosen }: HomeLimitsPanelProps) {
  const [tab, setTab] = useState<'chosen' | 'all'>('chosen');

  const sorted = [...accounts].sort((first, second) => homeLimitsTop(second) - homeLimitsTop(first));
  const shown = tab === 'chosen' ? [chosen] : sorted;

  return (
    <div className={styles.panel}>
      <div
        aria-label="Usage view"
        className={styles.tabs}
        role="tablist"
      >
        {([['chosen', chosen.name], ['all', 'All usage']] as const).map(([id, label]) => (
          <button
            aria-selected={tab === id}
            className={styles.tab}
            key={id}
            role="tab"
            type="button"
            onClick={() => setTab(id)}
          >{label}</button>
        ))}
      </div>
      {shown.map((account) => (
        <section className={styles.account} key={account.providerId}>
          <header className={styles.head}>
            <ProviderLogo providerId={account.providerId} size={18} />
            <span className={styles.who}>
              <strong>{account.name}</strong>
              {account.email ? <span className={styles.email}>{account.email}</span> : null}
            </span>
            {account.plan ? <span className={styles.plan}>{account.plan}</span> : null}
          </header>
          {homeLimitsRows(account).map((row) => (
            <div className={styles.row} key={row.key}>
              <span className={styles.label}>{row.label}</span>
              <span className={styles.value}>{`${Math.round(row.usedPercent)}%`}</span>
              <span className={styles.left}>{homeLimitsLeft(row.resetsAt)}</span>
              <span className={styles.bar}>
                <span
                  className={styles.fill}
                  data-level={chatContextLevel(row.usedPercent / 100)}
                  style={{ width: `${Math.min(100, row.usedPercent)}%` }}
                />
              </span>
            </div>
          ))}
          {account.resets === null ? null : (
            <p className={styles.resets}>{`Limit resets · ${account.resets} available`}</p>
          )}
        </section>
      ))}
    </div>
  );
}
