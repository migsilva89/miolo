import { BoardBot, BoardClear, BoardHead, BoardShows, BoardWaiting } from './board-kit';
import styles from './board.module.css';
import { HELLO_ROUTINES } from './hello.constants';
import { helloAgo, helloEuro } from './hello.utils';
import type * as HelloSchemas from './hello.schemas';
import type { ViewBoardProps } from '@miolo/module-kit';
import type { z } from 'zod';

export function BoardMoney({ data, now, ask, run }: { data: z.infer<typeof HelloSchemas.helloData>; now: number; ask: ViewBoardProps['ask']; run: ViewBoardProps['run'] }) {
  const { money } = data;
  const spent = money.categories.reduce((sum, category) => sum + category.spent, 0);

  return (
    <div className={styles.tab}>
      <div className={styles.main}>
        <BoardHead
          kind="money"
          meta={`${money.month} · from your bank and the receipts found in Mail`}
          name="Finances"
          tone="green"
        />
        <div className={styles.progress}>
          <span className={styles.big}>{helloEuro(spent)} <span>of {helloEuro(money.budget)} this month</span></span>
          <span className={styles.bar}><span style={{ width: `${Math.min(100, Math.round((spent / money.budget) * 100))}%` }} /></span>
        </div>
        {money.proposal ? (
          <BoardWaiting
            ask={ask}
            bot={HELLO_ROUTINES.budget}
            question="Where did my money go this month, and what could I cut?"
            run={run}
            text={money.proposal.text}
            tool="hello_refund"
          />
        ) : <BoardClear text="Nothing odd this month. The Budget check sends a summary on Sunday." />}
        <div className={styles.categories}>
          {money.categories.map((category) => (
            <div className={styles.category} key={category.name}>
              <span className={styles.categoryHead}><span>{category.name}</span><span>{helloEuro(category.spent)} / {helloEuro(category.budget)}</span></span>
              <span className={styles.bar} data-over={category.spent > category.budget ? true : undefined}>
                <span style={{ width: `${Math.min(100, Math.round((category.spent / category.budget) * 100))}%` }} />
              </span>
            </div>
          ))}
        </div>
        <ul aria-label="Latest transactions" className={styles.surface}>
          {money.transactions.map((item) => (
            <li className={styles.row} key={item.id}>
              <span className={styles.rowIcon} data-tone="green">{item.merchant.slice(0, 1)}</span>
              <span className={styles.rowText}>
                <span className={styles.rowTitle}><b>{item.merchant}</b></span>
                <span className={styles.rowMeta}>{item.category} · {helloAgo(item.at, now)}{item.from ? ` · ${item.from}` : ''}</span>
              </span>
              {item.flag ? <span className={styles.status}><span className={styles.dot} data-tone={item.flag === 'Refund asked' ? 'plain' : 'need'} />{item.flag}</span> : null}
              <span className={styles.amount} data-in={item.amount > 0 ? true : undefined}>{helloEuro(item.amount)}</span>
            </li>
          ))}
        </ul>
        <BoardShows items={['Reads your bank export', 'Gets receipts from the Mail example', 'Flags odd charges', 'Drafts the refund email in Mail']} />
      </div>
      <BoardBot
        bot={HELLO_ROUTINES.budget}
        data={data}
        isAsking={money.proposal !== null}
        now={now}
      />
    </div>
  );
}
