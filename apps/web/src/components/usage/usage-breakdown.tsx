import { BotFace } from '@miolo/ui';
import { ChevronRight } from 'lucide-react';
import styles from './usage.module.css';
import { USAGE_NUMBERS, usageCost } from './usage.utils';
import type { BotTarget, UsageReport } from '@miolo/contracts';

interface UsageBreakdownProps {
  metric: 'tokens' | 'cost';
  report: UsageReport;
  section: string;
  onBot: (bot: BotTarget) => void;
}

export function UsageBreakdown({ metric, report, section, onBot }: UsageBreakdownProps) {
  const bots = section === 'bots';

  const rows = bots
    ? report.bots.filter((row) => row.usage.calls > 0).map((row) => ({ kind: 'bot' as const, row }))
    : report.models.map((row) => ({ kind: 'model' as const, row }));

  if (rows.length === 0) {
    return <p className={styles.note}>No recorded model calls in this period.</p>;
  }

  return (
    <div className={styles.table}>
      <table>
        <thead>
          <tr><th>{bots ? 'Bot' : 'Model'}</th><th>{bots ? 'Space' : 'Provider'}</th><th>Calls</th><th>Tokens</th><th>Est. cost</th></tr>
        </thead>
        <tbody>
          {rows.sort((a, b) => b.row.usage[metric] - a.row.usage[metric]).map(({ kind, row }) => (
            <tr key={kind === 'bot' ? row.key : `${row.provider}/${row.model}`}>
              <td>{kind === 'bot' ? (
                <button
                  className={styles.rowAction}
                  type="button"
                  onClick={() => onBot(row)}
                >
                  <BotFace
                    {...row.face}
                    mood="resting"
                    size={28}
                  />
                  <span>{row.name}</span>
                  <ChevronRight size={13} />
                </button>
              ) : row.model}</td>
              <td>{kind === 'bot' ? row.space : row.provider}</td>
              <td>{USAGE_NUMBERS.format(row.usage.calls)}</td>
              <td>{USAGE_NUMBERS.format(row.usage.tokens)}</td>
              <td>{usageCost(row.usage)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
