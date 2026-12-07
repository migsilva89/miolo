import { Button, Dialog, DialogClose, DialogContent, DialogTrigger, DropdownMenu, SegmentedControl, Tooltip } from '@miolo/ui';
import { ChartNoAxesColumn, Check, ChevronLeft, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import { DialogExpand } from '../dialog/dialog-expand';
import frame from '../dialog/dialog-frame.module.css';
import bar from '../space/space-window.module.css';
import { UsageActivityList } from './usage-activity';
import { UsageBreakdown } from './usage-breakdown';
import { UsageLimits } from './usage-limits';
import { UsageSummary } from './usage-summary';
import styles from './usage.module.css';
import type * as ContractsTypes from '@miolo/contracts';
import type { ReactElement } from 'react';

const RANGE = [7, 30, 90] as const;
const VIEWS = [{ value: 'tokens', label: 'Tokens' }, { value: 'cost', label: 'Cost' }, { value: 'limits', label: 'Limits' }];
const SECTIONS = [{ value: 'bots', label: 'Bots' }, { value: 'models', label: 'Models' }, { value: 'activity', label: 'Activity' }];

interface UsageDialogProps {
  trigger: ReactElement;
  initialBot?: ContractsTypes.BotTarget;
  defaultOpen?: boolean;
}

export function UsageDialog({ trigger, initialBot, defaultOpen }: UsageDialogProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  return (
    <Dialog
      defaultOpen={defaultOpen}
      onOpenChange={(open) => {
        if (open) {
          setIsExpanded(false);
        }
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent
        bare
        className={`${frame.frame} ${styles.dialog}`}
        data-expanded={isExpanded || undefined}
        overlayClassName={frame.backdrop}
        title="Usage"
      >
        <UsageDialogContent
          initialBot={initialBot}
          isExpanded={isExpanded}
          onExpand={() => setIsExpanded((current) => !current)}
        />
      </DialogContent>
    </Dialog>
  );
}

interface UsageDialogContentProps {
  initialBot?: ContractsTypes.BotTarget;
  isExpanded: boolean;
  onExpand: () => void;
}

function UsageDialogContent({ initialBot, isExpanded, onExpand }: UsageDialogContentProps) {
  const [days, setDays] = useState<ContractsTypes.UsageInput['days']>(30);
  const [space, setSpace] = useState('');
  const [target, setTarget] = useState(initialBot);
  const [mode, setMode] = useState<'tokens' | 'cost' | 'limits'>('tokens');
  const [section, setSection] = useState(initialBot ? 'activity' : 'bots');
  const [day, setDay] = useState<number>();
  const [source, setSource] = useState<ContractsTypes.UsageSource>();
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState<ContractsTypes.UsageActivity | null>(null);
  const [result, setResult] = useState<{ key: string; overviewKey: string; report: ContractsTypes.UsageReport }>();
  const [failed, setFailed] = useState<string>();
  const [attempt, setAttempt] = useState(0);
  const revealActivity = useRef(false);
  const instanceId = target?.instanceId ?? (space || undefined);
  const botId = target?.botId;
  const overviewKey = JSON.stringify([days, instanceId, botId]);
  const key = JSON.stringify([overviewKey, day, source, offset, attempt]);
  const report = result?.overviewKey === overviewKey ? result.report : undefined;
  const isPending = result?.key !== key && failed !== key;
  const spaces = [...new Map(result?.report.bots.map((bot) => [bot.instanceId, bot.space])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
  const bot = report?.bots.find((row) => row.botId === botId && row.instanceId === instanceId);
  const metric = mode === 'cost' ? 'cost' : 'tokens';

  useEffect(() => {
    let current = true;

    void rpc.bots.usage({
      days,
      instanceId,
      botId,
      day,
      source,
      offset,
    }).then((loaded) => {
      if (current) {
        setResult({
          key,
          overviewKey,
          report: loaded,
        });
      }
    }, () => {
      if (current) {
        setFailed(key);
      }
    });

    return () => {
      current = false;
    };
  }, [days, instanceId, botId, day, source, offset, key, overviewKey]);

  const showBreakdown = (heading: HTMLHeadingElement | null) => {
    if (!heading || !revealActivity.current) {
      return;
    }

    revealActivity.current = false;
    heading.focus({ preventScroll: true });
    heading.scrollIntoView({ block: 'start' });
  };

  const resetActivity = () => {
    setDay(undefined);
    setOffset(0);
    setSelected(null);
  };

  const selectBot = (value: ContractsTypes.BotTarget) => {
    resetActivity();
    setSource(undefined);
    setTarget(value);
    setSection('activity');
  };

  return (
    <>
      <header className={`${bar.bar} ${styles.header}`}>
        <h2 className={bar.title}><ChartNoAxesColumn aria-hidden="true" size={16} />Usage</h2>
        <div className={styles.filters}>
          <div className={styles.scope}>
            {target ? (
              <Button
                size="sm"
                type="button"
                variant="ghost"
                onClick={() => {
                  resetActivity();
                  setTarget(undefined);
                  setSource(undefined);
                  setSection('bots');
                }}
              ><ChevronLeft size={14} /> All bots</Button>
            ) : (
              <DropdownMenu
                align="start"
                items={[
                  {
                    label: 'All spaces',
                    icon: space === '' ? <Check size={14} /> : undefined,
                    onSelect: () => {
                      resetActivity();
                      setSpace('');
                    },
                  },
                  ...spaces.map(([id, name]) => ({
                    label: name,
                    icon: space === id ? <Check size={14} /> : undefined,
                    onSelect: () => {
                      resetActivity();
                      setSpace(id);
                    },
                  })),
                ]}
                label={spaces.find(([id]) => id === space)?.[1] ?? 'All spaces'}
              />
            )}
            <DropdownMenu
              align="start"
              items={RANGE.map((value) => ({
                label: `${value} days`,
                icon: days === value ? <Check size={14} /> : undefined,
                onSelect: () => {
                  resetActivity();
                  setDays(value);
                },
              }))}
              label={`${days} days`}
            />
          </div>
          <SegmentedControl
            appearance="toolbar"
            label="Usage view"
            options={VIEWS}
            value={mode}
            onValueChange={(value) => {
              if (value === 'limits' || value === 'cost' || value === 'tokens') {
                setMode(value);
              }
            }}
          />
        </div>
        <div className={styles.actions}>
          <DialogExpand
            className={bar.tool}
            isExpanded={isExpanded}
            onExpand={onExpand}
          />
          <span className={bar.divider} />
          <Tooltip content="Close Usage" side="bottom">
            <DialogClose aria-label="Close Usage" className={bar.tool}><X size={15} /></DialogClose>
          </Tooltip>
        </div>
      </header>
      <div className={styles.body}>
        {mode === 'limits' ? <UsageLimits /> : (
          <>
            {!report && isPending ? <output className={styles.note}>Loading usage…</output> : null}
            {failed === key ? (
              <div className={styles.sectionBar}><p role="alert">Usage couldn’t be loaded.</p><Button
                size="sm"
                type="button"
                onClick={() => setAttempt((count) => count + 1)}
              >Try again</Button></div>
            ) : null}
            {report ? (
              <>
                {report.partial ? <output className={styles.note}>Some saved usage couldn’t be read. Totals may be incomplete.</output> : null}
                {report.undated ? <p className={styles.note}>Older memory usage has no recorded dates. It isn’t included in this period.</p> : null}
                <UsageSummary
                  bot={bot}
                  day={day}
                  metric={metric}
                  report={report}
                  onBot={selectBot}
                  onDay={(value) => {
                    revealActivity.current = true;
                    setDay(value);
                    setOffset(0);
                    setSelected(null);
                    setSection('activity');
                  }}
                />
                <div className={styles.sectionBar}>
                  <h3 ref={showBreakdown} tabIndex={-1}>Breakdown</h3>
                  <SegmentedControl
                    appearance="toolbar"
                    label="Breakdown"
                    options={target ? SECTIONS.slice(1) : SECTIONS}
                    value={section}
                    onValueChange={(value) => {
                      setSelected(null);
                      setSection(value);
                    }}
                  />
                </div>
                {section === 'activity' ? null : (
                  <UsageBreakdown
                    metric={metric}
                    report={report}
                    section={section}
                    onBot={selectBot}
                  />
                )}
                {section === 'activity' && failed !== key ? (
                  <UsageActivityList
                    offset={offset}
                    pending={isPending}
                    report={report}
                    selected={selected}
                    source={source}
                    onPage={setOffset}
                    onSelect={setSelected}
                    onSource={(value) => {
                      setSource(value);
                      setOffset(0);
                      setSelected(null);
                    }}
                  />
                ) : null}
                {report.totals.calls > 0 ? (
                  <p className={styles.note}>Estimated cost uses API rates. {report.totals.priced < report.totals.calls ? 'Some calls have no price.' : ''}</p>
                ) : null}
              </>
            ) : null}
          </>
        )}
      </div>
    </>
  );
}
