import { INSTANCE_REFRESH_MINUTES } from '@miolo/contracts';
import { useEffect, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import styles from './panel-bot-page.module.css';
import type { CardRefresh } from '@miolo/contracts';

const PANEL_REFRESH_TICK_MS = 5000;

interface PanelCardRefreshProps {
  instanceId: string;
  refresh: CardRefresh;
}

export function PanelCardRefresh({ instanceId, refresh }: PanelCardRefreshProps) {
  const [minutes, setMinutes] = useState(String(refresh.minutes));
  const [problem, setProblem] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), PANEL_REFRESH_TICK_MS);

    return () => clearInterval(timer);
  }, []);

  const save = async () => {
    const value = Number(minutes);

    if (value === refresh.minutes) {
      return;
    }

    if (!Number.isInteger(value) || value < INSTANCE_REFRESH_MINUTES.min || value > INSTANCE_REFRESH_MINUTES.max) {
      setProblem(`Use a whole number from ${INSTANCE_REFRESH_MINUTES.min} to ${INSTANCE_REFRESH_MINUTES.max}`);
      return;
    }

    setProblem(null);
    await rpc.instances.refreshEvery({ instanceId, minutes: value });
  };

  const panelRefreshAgo = (at: number) => {
    const seconds = Math.max(0, Math.round((now - at) / 1000));

    if (seconds < 10) {
      return 'just now';
    }

    return seconds < 60 ? `${seconds} s ago` : `${Math.round(seconds / 60)} min ago`;
  };

  const last = refresh.at === null ? 'Not refreshed yet' : `Last refreshed ${panelRefreshAgo(refresh.at)}`;

  return (
    <form
      className={styles.row}
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <label className={styles.rowText} htmlFor={`${instanceId}-refresh`}>
        <span className={styles.rowTitle}>Refresh every (minutes)</span>
        <span className={styles.rowNote}>{problem ?? (refresh.isRunning ? 'Refreshing now…' : last)}</span>
      </label>
      <input
        className={styles.input}
        id={`${instanceId}-refresh`}
        inputMode="numeric"
        max={INSTANCE_REFRESH_MINUTES.max}
        min={INSTANCE_REFRESH_MINUTES.min}
        type="number"
        value={minutes}
        onBlur={() => void save()}
        onChange={(event) => setMinutes(event.target.value)}
      />
    </form>
  );
}
