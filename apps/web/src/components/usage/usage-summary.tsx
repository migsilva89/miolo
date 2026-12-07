import { BotFace, Button, COLOR_BY_ID, DropdownMenu, LineChart } from '@miolo/ui';
import { Check } from 'lucide-react';
import styles from './usage.module.css';
import { USAGE_DATE, USAGE_DOLLARS, USAGE_NUMBERS, usageCost } from './usage.utils';
import type { UsageMeasure, UsageReport } from '@miolo/contracts';

const TOKEN_TYPES = [
  { key: 'cacheRead', label: 'Cache read', tone: 'var(--neutral-7)' },
  { key: 'input', label: 'Uncached input', tone: 'var(--neutral-6)' },
  { key: 'cacheWrite', label: 'Cache write', tone: 'var(--neutral-9)' },
  { key: 'output', label: 'Output', tone: 'var(--foreground)' },
] as const;

interface UsageSummaryProps {
  report: UsageReport;
  metric: 'tokens' | 'cost';
  bot: UsageReport['bots'][number] | undefined;
  day?: number;
  onBot: (bot: UsageReport['bots'][number]) => void;
  onDay: (day: number | undefined) => void;
}

export function UsageSummary({ report, metric, bot, day, onBot, onDay }: UsageSummaryProps) {
  const active = report.bots.filter((candidate) => candidate.usage.calls > 0);
  const top = (bot ? [bot] : active).sort((a, b) => b.usage[metric] - a.usage[metric]).slice(0, 3);

  const title = metric === 'tokens' ? 'Daily processed tokens' : 'Daily estimated cost';

  const dayValue = (usage: UsageMeasure | undefined) => {
    if (!usage) {
      return 0;
    }

    return metric === 'cost' && usage.priced === 0 ? undefined : usage[metric];
  };

  const plot = report.days.map((row, i) => {
    const values: Partial<Record<string, UsageMeasure>> = row.bots;

    const label = USAGE_DATE.format(row.at);
    const showTick = i % Math.ceil((report.days.length - 1) / 4) === 0 || i === report.days.length - 1;

    return {
      key: String(row.at),
      label,
      axisLabel: showTick ? label : undefined,
      values: Object.fromEntries(top.map((series) => [series.key, dayValue(values[series.key])])),
    };
  });

  const peak = report.days.reduce<{ at?: number; value: number }>((best, row) => {
    const value = Object.values(row.bots).reduce((sum, item) => sum + (dayValue(item) ?? 0), 0);

    return value > best.value ? { at: row.at, value } : best;
  }, { value: 0 });

  const total = TOKEN_TYPES.reduce((count, item) => count + report.totals[item.key], 0);
  const { totals } = report;

  return (
    <>
      <div className={styles.overview}>
        <section>
          <span className={styles.note}>{metric === 'tokens' ? 'Processed tokens' : 'Estimated cost'}</span>
          <strong className={styles.readout}>{metric === 'tokens' ? USAGE_NUMBERS.format(totals.tokens) : usageCost(totals)}</strong>
          <div className={styles.facts}>
            {metric === 'tokens' ? <div><strong>{usageCost(totals)}</strong><small>Est. cost</small></div> : <div><strong>{USAGE_NUMBERS.format(totals.tokens)}</strong><small>Tokens</small></div>}
            <div><strong>{USAGE_NUMBERS.format(totals.calls)}</strong><small>Model calls</small></div>
          </div>
          {bot ? (
            <div className={styles.leader}>
              <BotFace
                {...bot.face}
                mood="resting"
                size={27}
              />
              <strong>{bot.name}</strong>
            </div>
          ) : top.map((leader) => (
            <button
              className={styles.leader}
              key={leader.key}
              type="button"
              onClick={() => onBot(leader)}
            >
              <BotFace
                {...leader.face}
                mood="resting"
                size={27}
              />
              <span>{leader.name}</span>
              <strong>{metric === 'tokens' ? USAGE_NUMBERS.format(leader.usage.tokens) : usageCost(leader.usage)}</strong>
            </button>
          ))}
        </section>
        <section className={styles.chart}>
          <div className={styles.sectionBar}>
            <div><h3>{title}</h3>{!bot && active.length > top.length ? <p className={styles.note}>Top {top.length} bots</p> : null}</div>
            <div className={styles.chartActions}>
              {peak.at !== undefined ? (
                <Button
                  size="sm"
                  type="button"
                  variant="ghost"
                  onClick={() => onDay(peak.at)}
                >
                  Peak {USAGE_DATE.format(peak.at)}
                </Button>
              ) : null}
              <DropdownMenu
                items={[
                  {
                    label: 'All days',
                    icon: day === undefined ? <Check size={14} /> : undefined,
                    onSelect: () => onDay(undefined),
                  },
                  ...[...report.days].reverse().map((row) => ({
                    label: USAGE_DATE.format(row.at),
                    icon: day === row.at ? <Check size={14} /> : undefined,
                    onSelect: () => onDay(row.at),
                  })),
                ]}
                label={day === undefined ? 'All days' : USAGE_DATE.format(day)}
              />
            </div>
          </div>
          {peak.value > 0 ? (
            <LineChart
              curve="linear"
              data={plot}
              formatTick={metric === 'cost' ? ((value) => USAGE_DOLLARS.format(value)) : undefined}
              height={144}
              label={title}
              legend={false}
              series={top.map((series) => ({ key: series.key, label: series.name, color: COLOR_BY_ID.get(series.face.color)?.hex }))}
            />
          ) : <p className={styles.note}>No {metric === 'cost' ? 'cost estimates' : 'tokens'} for this period.</p>}
        </section>
      </div>
      <section className={styles.mix}>
        <h3>Tokens by type</h3>
        <div aria-hidden="true" className={styles.shareBar}>
          {TOKEN_TYPES.map(({ key, tone }) => <span key={key} style={{ width: total ? `${totals[key] / total * 100}%` : '0%', background: tone }} />)}
        </div>
        <div className={styles.legend}>
          {TOKEN_TYPES.map(({ key, label, tone }) => <span key={key}><i aria-hidden="true" style={{ background: tone }} />{label} <strong>{USAGE_NUMBERS.format(totals[key])}</strong></span>)}
        </div>
      </section>
    </>
  );
}
