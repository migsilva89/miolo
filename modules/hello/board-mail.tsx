import { Button } from '@miolo/ui';
import { useEffect, useState } from 'react';
import { BoardBot, BoardClear, BoardHead, BoardShows, BoardWaiting } from './board-kit';
import styles from './board.module.css';
import { HELLO_MAIL_PAGE, HELLO_ROUTINES } from './hello.constants';
import { helloMailPage } from './hello.schemas';
import { helloAgo } from './hello.utils';
import type * as HelloSchemas from './hello.schemas';
import type { ViewBoardProps } from '@miolo/module-kit';
import type { z } from 'zod';

const MAIL_TAGS = {
  reply: { text: 'Needs your reply', tone: 'need' },
  answered: { text: 'Answered', tone: 'good' },
  travel: { text: 'Trip saved to the agenda', tone: 'plain' },
  receipt: { text: 'Sent to Finances', tone: 'plain' },
  archived: { text: 'Archived', tone: 'plain' },
  fyi: { text: 'For you to see', tone: 'plain' },
} as const;

export function BoardMail({ data, now, changedAt, ask, run }: {
  data: z.infer<typeof HelloSchemas.helloData>;
  now: number;
  changedAt: number | null;
  ask: ViewBoardProps['ask'];
  run: ViewBoardProps['run'];
}) {
  const { mail } = data;
  const [inbox, setInbox] = useState<z.infer<typeof helloMailPage>>({ items: [], next: null });
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    let isShown = true;

    void run('hello_mail_list', { limit: HELLO_MAIL_PAGE }).then((result) => {
      const page = result.status === 'done' ? helloMailPage.safeParse(result.data) : null;

      if (isShown && page?.success) {
        setInbox(page.data);
      }
    });

    return () => {
      isShown = false;
    };
  }, [run, changedAt]);

  const more = async (cursor: string) => {
    setIsLoading(true);

    const result = await run('hello_mail_list', { limit: HELLO_MAIL_PAGE, cursor });
    const page = result.status === 'done' ? helloMailPage.safeParse(result.data) : null;

    setIsLoading(false);

    if (page?.success) {
      setInbox((shown) => (shown.next === cursor ? { items: [...shown.items, ...page.data.items], next: page.data.next } : shown));
    }
  };

  return (
    <div className={styles.tab}>
      <div className={styles.main}>
        <BoardHead
          kind="mail"
          meta="A demo: every email here is made up"
          name="Mail"
          tone="sky"
        />
        {mail.drafts.map((draft) => (
          <BoardWaiting
            ask={ask}
            bot={HELLO_ROUTINES.mail}
            input={{ id: draft.id }}
            key={draft.id}
            question={`Make the reply to ${draft.to} shorter and warmer.`}
            run={run}
            text={`a reply to ${draft.to}`}
            tool="hello_mail_send"
          >
            <div className={styles.draft}>
              <span className={styles.draftTo}>To {draft.to} · {draft.subject}</span>
              <p className={styles.draftBody}>{draft.body}</p>
            </div>
          </BoardWaiting>
        ))}
        {mail.drafts.length === 0 ? <BoardClear text="Nothing to send. The Mail round keeps sorting in the background." /> : null}
        <ul aria-label="Inbox" className={styles.surface}>
          {inbox.items.map((item) => (
            <li className={styles.row} key={item.id}>
              <span className={styles.rowIcon} data-tone="sky">{item.from.slice(0, 1)}</span>
              <span className={styles.rowText}>
                <span className={styles.rowTitle}><b>{item.from}</b> · {item.subject}</span>
                <span className={styles.rowMeta}>{item.preview}</span>
              </span>
              <span className={styles.status}><span className={styles.dot} data-tone={MAIL_TAGS[item.tag].tone} />{MAIL_TAGS[item.tag].text}</span>
              <span className={styles.time}>{helloAgo(item.at, now)}</span>
            </li>
          ))}
        </ul>
        {inbox.next ? (
          <Button
            disabled={isLoading}
            size="sm"
            variant="ghost"
            onClick={() => void more(inbox.next ?? '')}
          >{`Show more of ${mail.inboxCount}`}</Button>
        ) : null}
        <BoardShows items={['Reads your inbox', 'A bot sorts and drafts; you send', 'Receipts go to Finances by themselves', 'Works with the window closed']} />
      </div>
      <BoardBot
        bot={HELLO_ROUTINES.mail}
        data={data}
        isAsking={mail.drafts.length > 0}
        now={now}
      />
    </div>
  );
}
