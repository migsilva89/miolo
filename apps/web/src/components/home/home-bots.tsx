import { BotFace, Popover, PopoverAnchor, PopoverContent, Tooltip } from '@miolo/ui';
import { Bot } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import { routineScheduleText, routineStatusText } from '../routine/routine.utils';
import styles from './home-bots.module.css';
import toolStyles from './home-tools.module.css';
import { homeBotsRows, homeBotsToday, homeBotsWhen } from './home.utils';
import type * as HomeTypes from '../../types/home.types';
import type * as ContractsTypes from '@miolo/contracts';

const HOME_BOTS_POLL_MS = 10_000;

interface HomeBotsBotProps {
  entry: HomeTypes.HomeBotsRow;
  now: number;
  onChat: (bot: ContractsTypes.BotTarget) => void;
}

function HomeBotsBot({ entry, now, onChat }: HomeBotsBotProps) {
  const homeBotsMood = () => {
    if (entry.bot.asking) {
      return 'asking';
    }

    return entry.bot.busy ? 'thinking' : 'resting';
  };

  return (
    <button
      className={styles.row}
      type="button"
      onClick={() => onChat({ instanceId: entry.instanceId, botId: entry.botId })}
    >
      <BotFace
        body={entry.bot.face.body}
        color={entry.bot.face.color}
        mood={homeBotsMood()}
        size={30}
      />
      <span className={styles.text}>
        <span className={styles.top}>
          <strong className={styles.name}>{entry.bot.name}</strong>
          <span className={styles.chip}>{entry.space}</span>
          {entry.lastAt === null ? null : <span className={styles.when}>{homeBotsWhen(entry.lastAt, now)}</span>}
        </span>
        <span className={styles.line} data-asking={entry.bot.asking || undefined}>
          {entry.bot.asking ? 'Waiting for your answer' : entry.lastLine ?? 'No messages yet'}
        </span>
      </span>
    </button>
  );
}

interface HomeBotsRoutineRowProps {
  item: HomeTypes.HomeBotsRoutine;
  now: number;
  onRoutines: (bot: ContractsTypes.BotTarget) => void;
}

function HomeBotsRoutineRow({ item, now, onRoutines }: HomeBotsRoutineRowProps) {
  const { routine, owner } = item;

  return (
    <button
      aria-label={`${routine.name}, ${owner.bot.name}`}
      className={styles.row}
      type="button"
      onClick={() => onRoutines({ instanceId: owner.instanceId, botId: owner.botId })}
    >
      <span className={styles.text}>
        <span className={styles.top}>
          <strong className={styles.name}>{routine.name}</strong>
          <span className={styles.when}>{routineScheduleText(routine.schedule)}</span>
        </span>
        <span className={styles.line}>{`${owner.bot.name} · ${owner.space} · ${routineStatusText(routine, now)}`}</span>
      </span>
    </button>
  );
}

interface HomeBotsListProps {
  approvals: ContractsTypes.WorkflowState['asking'];
  onWorkflow: (workflowId: string) => void;
  rows: HomeTypes.HomeBotsRows;
  tab: HomeTypes.HomeBotsTab;
  now: number;
  onAsk: (bot: ContractsTypes.BotTarget) => void;
  onChat: (bot: ContractsTypes.BotTarget) => void;
  onRoutines: (bot: ContractsTypes.BotTarget) => void;
}

function HomeBotsList({ approvals, onWorkflow, rows, tab, now, onAsk, onChat, onRoutines }: HomeBotsListProps) {
  if (tab === 'today') {
    const today = rows.routines.filter(({ routine }) => homeBotsToday(routine, now));

    return today.length === 0 ? <p className={styles.empty}>No routines today</p> : today.map((item) => (
      <HomeBotsRoutineRow
        item={item}
        key={item.routine.id}
        now={now}
        onRoutines={onRoutines}
      />
    ));
  }

  const waiting = rows.bots.filter((entry) => entry.bot.asking);
  const rest = rows.bots.filter((entry) => !entry.bot.asking);

  const section = (title: string, children: React.ReactNode[]) => (children.length === 0 ? null : (
    <section className={styles.section}>
      <h4 className={styles.heading}>{title}</h4>
      {children}
    </section>
  ));

  const bot = (entry: HomeTypes.HomeBotsRow) => (
    <HomeBotsBot
      entry={entry}
      key={`${entry.instanceId}/${entry.botId}`}
      now={now}
      onChat={entry.bot.asking ? onAsk : onChat}
    />
  );

  return rows.bots.length === 0 ? <p className={styles.empty}>No bots yet</p> : (
    <>
      {section('Waiting for you', [
        ...approvals.map((approval) => (
          <button
            aria-label={`${approval.workflowName}: ${approval.question}`}
            className={styles.row}
            key={`${approval.runId}/${approval.nodeId}`}
            type="button"
            onClick={() => onWorkflow(approval.workflowId)}
          >
            <span className={styles.text}>
              <span className={styles.top}>
                <strong className={styles.name}>{approval.workflowName}</strong>
                <span className={styles.chip}>Workflow</span>
              </span>
              <span data-asking className={styles.line}>{approval.question || 'Waiting for your approval'}</span>
            </span>
          </button>
        )),
        ...waiting.map(bot),
      ])}
      {section('All bots', rest.map(bot))}
    </>
  );
}

interface HomeBotsProps {
  approvals: ContractsTypes.WorkflowState['asking'];
  onWorkflow: (workflowId: string) => void;
  instances: ContractsTypes.InstanceSummary[];
  onAsk: (bot: ContractsTypes.BotTarget, anchor: HTMLElement) => void;
  onChat: (bot: ContractsTypes.BotTarget) => void;
  onRoutines: (bot: ContractsTypes.BotTarget) => void;
}

export function HomeBots({ approvals, onWorkflow, instances, onAsk, onChat, onRoutines }: HomeBotsProps) {
  const [tab, setTab] = useState<HomeTypes.HomeBotsTab | null>(null);
  const [overview, setOverview] = useState<{ value: ContractsTypes.BotOverview; at: number } | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const anchor = useRef<HTMLDivElement>(null);
  const isOpen = tab !== null;
  const waiting = instances.reduce((count, instance) => count + instance.bots.filter((bot) => bot.asking).length, 0);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    let isLive = true;

    const homeBotsLoad = () => rpc.bots.overview().then((value) => {
      if (!isLive) {
        return;
      }

      setOverview({ value, at: Date.now() });
      setFailure(null);
    }, () => {
      if (isLive) {
        setFailure('Could not load the bots');
      }
    });

    void homeBotsLoad();
    const timer = setInterval(() => void homeBotsLoad(), HOME_BOTS_POLL_MS);

    return () => {
      isLive = false;
      clearInterval(timer);
    };
  }, [isOpen]);

  const rows = overview ? homeBotsRows(instances, overview.value, query) : null;

  const close = () => {
    setTab(null);
    setQuery('');
  };

  const pick = (next: ContractsTypes.BotTarget, then: (bot: ContractsTypes.BotTarget) => void) => {
    close();
    then(next);
  };

  return (
    <Popover
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) {
          close();
        }
      }}
    >
      <PopoverAnchor asChild>
        <div className={toolStyles.tools} ref={anchor}>
          <Tooltip content="Bots" side="bottom">
            <button
              aria-expanded={isOpen}
              aria-label={waiting > 0 ? `Bots, ${waiting} waiting for you` : 'Bots'}
              className={toolStyles.tool}
              data-on={isOpen || undefined}
              type="button"
              onClick={() => (isOpen ? close() : setTab('bots'))}
            >
              <Bot size={16} />
              {waiting > 0 ? <span className={styles.count}>{waiting}</span> : null}
            </button>
          </Tooltip>
        </div>
      </PopoverAnchor>
      <PopoverContent
        align="end"
        aria-label="Bots"
        className={styles.panel}
        side="bottom"
        onInteractOutside={(event) => {
          if (event.target instanceof Node && anchor.current?.contains(event.target)) {
            event.preventDefault();
          }
        }}
      >
        <div className={styles.tabs} role="tablist">
          {(['bots', 'today'] as const).map((each) => (
            <button
              aria-selected={tab === each}
              className={styles.tab}
              key={each}
              role="tab"
              type="button"
              onClick={() => setTab(each)}
            >{each === 'bots' ? 'Bots' : 'Today'}</button>
          ))}
        </div>
        <input
          aria-label="Search"
          className={styles.search}
          placeholder={tab === 'today' ? 'Search routines' : 'Search bots'}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        {failure ? <p className={styles.failure}>{failure}</p> : null}
        <div className={styles.list}>
          {rows && overview && tab ? (
            <HomeBotsList
              approvals={approvals}
              now={overview.at}
              rows={rows}
              tab={tab}
              onAsk={(bot) => pick(bot, (target) => {
                if (anchor.current) {
                  onAsk(target, anchor.current);
                }
              })}
              onChat={(bot) => pick(bot, onChat)}
              onRoutines={(bot) => pick(bot, onRoutines)}
              onWorkflow={(workflowId) => {
                close();
                onWorkflow(workflowId);
              }}
            />
          ) : <p className={styles.empty}>Loading…</p>}
        </div>
      </PopoverContent>
    </Popover>
  );
}
