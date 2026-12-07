import { Button, SegmentedControl, Skeleton, Tooltip } from '@miolo/ui';
import { useState } from 'react';
import { BoardSample } from './board-sample';
import styles from './board-today.module.css';
import { TODAY_SAMPLE } from './hello.samples';
import type { helloSampleState } from './hello.schemas';
import type { z } from 'zod';

function TodayLine({ line }: { line: keyof typeof TODAY_SAMPLE.lines }) {
  return (
    <Tooltip content={TODAY_SAMPLE.lines[line]}>
      <span className={styles.line} data-line={line}>{line}<span className={styles.hidden}> {TODAY_SAMPLE.lines[line]}</span></span>
    </Tooltip>
  );
}

function TodayBoard({ rows, state }: {
  rows: readonly ((typeof TODAY_SAMPLE.rows)[number] | (typeof TODAY_SAMPLE.tomorrow)[number])[];
  state: z.infer<typeof helloSampleState>;
}) {
  if (state === 'loading') {
    return <div className={styles.board}><Skeleton label="Reading the calendar" lines={5} /></div>;
  }

  if (state === 'empty') {
    return (
      <div className={styles.quiet}>
        <p>Nothing planned. The calendar answered at 13:40 with an empty day.</p>
        <Button size="sm" variant="secondary">Add something</Button>
      </div>
    );
  }

  return (
    <table className={styles.board}>
      <thead>
        <tr>
          <th className={styles.timeCol}>Time</th>
          <th className={styles.lineCol}><span className={styles.hidden}>Line</span></th>
          <th>What</th>
          <th className={styles.where}>Where</th>
          <th className={styles.statusCol}>Status</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr data-state={row.state} key={`${row.time}${row.what}`}>
            <td className={styles.time}>{row.time}</td>
            <td><TodayLine line={row.line} /></td>
            <td className={styles.what}>{row.what}</td>
            <td className={styles.where}>{row.where}</td>
            <td className={styles.statusCol}><span className={styles.status}>{row.status}</span></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function BoardToday() {
  const [view, setView] = useState<'today' | 'tomorrow'>('today');
  const [state, setState] = useState<z.infer<typeof helloSampleState>>('full');
  const isShown = state === 'full' || state === 'error';

  return (
    <div className={styles.root} data-style="soft-planes">
      <p className={styles.now}>Now <b>{TODAY_SAMPLE.now}</b> · {TODAY_SAMPLE.done} done since 08:00 · <a href="#today">show them</a></p>
      {isShown && view === 'today' ? (
        <section aria-label="Next" className={styles.plate}>
          <span className={styles.plateTime}>{TODAY_SAMPLE.next.time}</span>
          <span className={styles.plateWhat}>
            <b>{TODAY_SAMPLE.next.what}</b>
            <span>{TODAY_SAMPLE.next.where}</span>
          </span>
          <span className={styles.plateLeave}>{TODAY_SAMPLE.next.leave}</span>
        </section>
      ) : null}
      {state === 'error' ? (
        <p className={styles.notice}>The work calendar did not answer at 13:40, so work items may be missing. <a href="#today">Read it again</a></p>
      ) : null}
      <SegmentedControl
        label="Day"
        options={[{ value: 'today', label: 'Today' }, { value: 'tomorrow', label: 'Tomorrow · first at 08:30' }]}
        value={view}
        onValueChange={(chosen) => setView(chosen === 'tomorrow' ? 'tomorrow' : 'today')}
      />
      <TodayBoard rows={view === 'today' ? TODAY_SAMPLE.rows.filter((row) => state !== 'error' || row.line !== 'W') : TODAY_SAMPLE.tomorrow} state={state} />
      <footer className={styles.foot}>
        <span className={styles.legend}>
          {Object.entries(TODAY_SAMPLE.lines).map(([line, name]) => (
            <span key={line}><span className={styles.line} data-line={line}>{line}</span> {name}</span>
          ))}
        </span>
        <span>Design example · sample data</span>
        <BoardSample value={state} onChange={setState} />
      </footer>
    </div>
  );
}
