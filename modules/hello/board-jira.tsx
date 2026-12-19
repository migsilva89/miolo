import { BoardIcon } from './board-icon';
import { BoardBot, BoardClear, BoardHead, BoardShows, BoardWaiting } from './board-kit';
import styles from './board.module.css';
import { HELLO_ROUTINES } from './hello.constants';
import type * as HelloSchemas from './hello.schemas';
import type { ViewBoardProps } from '@miolo/module-kit';
import type { z } from 'zod';

const JIRA_COLUMNS = [
  { id: 'todo', label: 'To do' },
  { id: 'doing', label: 'In progress' },
  { id: 'review', label: 'In review' },
  { id: 'done', label: 'Done' },
] as const;

export function BoardJira({ data, now, ask, run }: { data: z.infer<typeof HelloSchemas.helloData>; now: number; ask: ViewBoardProps['ask']; run: ViewBoardProps['run'] }) {
  const { jira } = data;
  const total = jira.issues.reduce((sum, issue) => sum + issue.points, 0);
  const done = jira.issues.filter((issue) => issue.status === 'done').reduce((sum, issue) => sum + issue.points, 0);

  return (
    <div className={styles.tab}>
      <div className={styles.main}>
        <BoardHead
          kind="jira"
          meta={`Project ${jira.project} · ${jira.sprint} · ${jira.daysLeft} days left`}
          name="Jira"
          tone="violet"
        />
        <div className={styles.progress}>
          <span className={styles.progressText}><b>{done}</b> of {total} points done</span>
          <span className={styles.bar}><span style={{ width: `${Math.round((done / total) * 100)}%` }} /></span>
        </div>
        {jira.proposal ? (
          <BoardWaiting
            ask={ask}
            bot={HELLO_ROUTINES.standup}
            expect={[
              {
                op: 'put',
                list: 'jira.issues',
                match: { key: jira.proposal.key },
                item: { status: 'done' },
              },
              {
                op: 'set',
                path: 'jira.proposal',
                value: null,
              },
            ]}
            question="What is at risk in this sprint, and what should I unblock first?"
            run={run}
            text={jira.proposal.text}
            tool="hello_jira_move"
          />
        ) : <BoardClear text="The board is tidy. The Standup routine writes tomorrow's note at 9:00." />}
        <div className={styles.columns}>
          {JIRA_COLUMNS.map((column) => {
            const issues = jira.issues.filter((issue) => issue.status === column.id);

            return (
              <section aria-label={column.label} className={styles.column} key={column.id}>
                <span className={styles.columnHead}>{column.label} <span>{issues.length}</span></span>
                {issues.map((issue) => (
                  <div className={styles.ticket} data-blocked={issue.blocked ? true : undefined} key={issue.key}>
                    <span className={styles.ticketKey}>{issue.key} · {issue.points} pts</span>
                    <span className={styles.ticketTitle}>{issue.title}</span>
                    {issue.blocked ? <span className={styles.ticketBlocked}><BoardIcon kind="alert" /> {issue.blocked}</span> : null}
                    <span className={styles.ticketWho}>{issue.who}</span>
                  </div>
                ))}
              </section>
            );
          })}
        </div>
        <section className={styles.quote}>
          <span className={styles.label}>Today&apos;s standup, written by the Standup routine at 9:00</span>
          <p>{jira.standup}</p>
        </section>
        <BoardShows items={['Reads your Jira project', 'Writes the standup every weekday', 'Spots what is blocked', 'Moves issues only after you say yes']} />
      </div>
      <BoardBot
        bot={HELLO_ROUTINES.standup}
        data={data}
        isAsking={jira.proposal !== null}
        now={now}
      />
    </div>
  );
}
