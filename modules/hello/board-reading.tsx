import { Button, SegmentedControl, Skeleton, Tooltip } from '@miolo/ui';
import { useState } from 'react';
import styles from './board-reading.module.css';
import { BoardSample } from './board-sample';
import { READING_SAMPLE } from './hello.samples';
import type { helloSampleState } from './hello.schemas';
import type { z } from 'zod';

function ReadingRow({ item, isRead, onRead }: { item: { title: string; source: string; minutes: number }; isRead: boolean; onRead: () => void }) {
  return (
    <li className={styles.row} data-read={isRead ? true : undefined}>
      <a className={styles.headline} href="#reading">{item.title}</a>
      <span className={styles.source}>{item.source}</span>
      <span className={styles.agate}>{item.minutes}′</span>
      <Tooltip content={isRead ? 'Read' : 'Mark as read'}>
        <button aria-label={`Mark "${item.title}" as read`} className={styles.mark} disabled={isRead} type="button" onClick={onRead}><svg aria-hidden="true" fill="none" height="14" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 16 16" width="14"><path d="M3 8.5l3.2 3L13 4.5" /></svg></button>
      </Tooltip>
    </li>
  );
}

function ReadingList({ state }: { state: z.infer<typeof helloSampleState> }) {
  const [read, setRead] = useState<string[]>([]);
  const { lead } = READING_SAMPLE;

  if (state === 'loading') {
    return <div className={styles.columns}><Skeleton label="Fetching the list" lines={6} /></div>;
  }

  if (state === 'empty') {
    return (
      <div className={styles.quiet}>
        <p>Nothing waiting. Send a link to the bot, or save one from the Web pane, and it lands here.</p>
        <Button size="sm" variant="secondary">Paste a link</Button>
      </div>
    );
  }

  const row = (item: { title: string; source: string; minutes: number }) => (
    <ReadingRow isRead={read.includes(item.title)} item={item} key={item.title} onRead={() => setRead((before) => [...before, item.title])} />
  );

  return (
    <>
      {state === 'error' ? (
        <p className={styles.notice}>The feed from <b>Coastline</b> did not answer at 08:40; its pieces are missing until the next read at 09:40. <a href="#reading">Read again now</a></p>
      ) : null}
      <article className={styles.lead}>
        <p className={styles.kicker}>Read first</p>
        <h4 className={styles.leadTitle}><a href="#reading">{lead.title}</a></h4>
        <p className={styles.standfirst}>{lead.standfirst}</p>
        <p className={styles.byline}>{lead.source} · <span className={styles.agate}>{lead.minutes} min</span> · {lead.saved}</p>
      </article>
      <div className={styles.columns}>
        <section aria-label="Saved today" className={styles.column}>
          <h5 className={styles.columnHead}>Saved today</h5>
          <ul className={styles.rows}>{READING_SAMPLE.today.filter((item) => state !== 'error' || item.source !== 'Coastline').map(row)}</ul>
        </section>
        <section aria-label="This week" className={styles.column}>
          <h5 className={styles.columnHead}>This week</h5>
          <ul className={styles.rows}>{READING_SAMPLE.week.map(row)}</ul>
        </section>
      </div>
      <p className={styles.folded}>{READING_SAMPLE.older} older than a month, folded · <a href="#reading">Show them</a></p>
    </>
  );
}

export function BoardReading() {
  const [view, setView] = useState<'waiting' | 'read'>('waiting');
  const [state, setState] = useState<z.infer<typeof helloSampleState>>('full');

  return (
    <div className={styles.root} data-style="pop-paper">
      <header className={styles.masthead}>
        <p className={styles.dateline}>{READING_SAMPLE.date}</p>
        <h3 className={styles.state}>
          {state === 'full' || state === 'error' ? <><span className={styles.count}>{READING_SAMPLE.waiting}</span> waiting, about {READING_SAMPLE.minutes} of reading.</> : null}
          {state === 'loading' ? 'Fetching the list.' : null}
          {state === 'empty' ? 'All read.' : null}
        </h3>
        <hr className={styles.double} />
      </header>
      <SegmentedControl
        label="Reading view"
        options={[{ value: 'waiting', label: 'To read' }, { value: 'read', label: `Read this week · ${READING_SAMPLE.readThisWeek}` }]}
        value={view}
        onValueChange={(next) => setView(next === 'read' ? 'read' : 'waiting')}
      />
      {view === 'waiting'
        ? <ReadingList state={state} />
        : <p className={styles.quietLine}>{READING_SAMPLE.readThisWeek} pieces read since Monday, 1 h 52 min in all. The longest: 24 min, on Saturday.</p>}
      <footer className={styles.foot}>
        <span>Design example · sample data</span>
        <BoardSample value={state} onChange={setState} />
      </footer>
    </div>
  );
}
