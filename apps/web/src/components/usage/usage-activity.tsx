import { usageSource } from '@miolo/contracts';
import { Button, DropdownMenu } from '@miolo/ui';
import { Check, ChevronLeft, ChevronRight } from 'lucide-react';
import styles from './usage.module.css';
import { USAGE_NUMBERS, USAGE_SOURCES, USAGE_TIME, usageCost } from './usage.utils';
import type { UsageActivity, UsageReport, UsageSource } from '@miolo/contracts';

interface UsageActivityListProps {
  report: UsageReport;
  source?: UsageSource;
  pending: boolean;
  offset: number;
  selected: UsageActivity | null;
  onSource: (source: UsageSource | undefined) => void;
  onPage: (offset: number) => void;
  onSelect: (activity: UsageActivity | null) => void;
}

export function UsageActivityList({ report, source, pending, offset, selected, onSource, onPage, onSelect }: UsageActivityListProps) {
  if (selected) {
    return (
      <section>
        <div className={styles.sectionBar}>
          <Button
            size="sm"
            type="button"
            variant="ghost"
            onClick={() => onSelect(null)}
          ><ChevronLeft size={14} /> Activity</Button>
          <strong>{selected.label ?? USAGE_SOURCES[selected.source]}</strong>
        </div>
        <div className={styles.table}>
          <table>
            <thead><tr><th>Model</th><th>Time</th><th>Tokens</th><th>Est. cost</th></tr></thead>
            <tbody>{selected.calls.map((call, index) => (
              <tr key={`${call.at}/${index}`}>
                <td>{call.model}</td><td>{USAGE_TIME.format(call.at)}</td><td>{USAGE_NUMBERS.format(call.usage.tokens)}</td><td>{usageCost(call.usage)}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </section>
    );
  }

  return (
    <section>
      <div className={styles.sectionBar}>
        <h3>Activity</h3>
        <DropdownMenu
          items={[
            {
              label: 'All activity',
              icon: source === undefined ? <Check size={14} /> : undefined,
              onSelect: () => onSource(undefined),
            },
            ...usageSource.options.map((value) => ({
              label: USAGE_SOURCES[value],
              icon: source === value ? <Check size={14} /> : undefined,
              onSelect: () => onSource(value),
            })),
          ]}
          label={source === undefined ? 'All activity' : USAGE_SOURCES[source]}
        />
      </div>
      {pending ? <output className={styles.note}>Loading activity…</output> : null}
      {!pending && report.activity.length === 0 ? <p className={styles.note}>No recorded activity for this selection.</p> : null}
      {!pending && report.activity.length > 0 ? (
        <div className={styles.table}>
          <table>
            <thead><tr><th>Run</th><th>Bot</th><th>Time</th><th>Tokens</th><th>Est. cost</th></tr></thead>
            <tbody>{report.activity.map((activity) => (
              <tr key={activity.id}>
                <td><button
                  className={styles.rowAction}
                  type="button"
                  onClick={() => onSelect(activity)}
                >
                  <span>{activity.label ?? USAGE_SOURCES[activity.source]}</span><ChevronRight size={13} />
                </button></td>
                <td>{report.bots.find((bot) => bot.key === activity.botKey)?.name}</td>
                <td>{USAGE_TIME.format(activity.at)}</td>
                <td>{USAGE_NUMBERS.format(activity.usage.tokens)}</td>
                <td>{usageCost(activity.usage)}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      ) : null}
      {!pending && (offset > 0 || report.more) ? (
        <div className={styles.pages}>
          <Button
            disabled={offset === 0}
            size="sm"
            type="button"
            variant="ghost"
            onClick={() => onPage(Math.max(0, offset - 20))}
          >Previous</Button>
          <Button
            disabled={!report.more}
            size="sm"
            type="button"
            variant="ghost"
            onClick={() => onPage(offset + 20)}
          >Next</Button>
        </div>
      ) : null}
    </section>
  );
}
