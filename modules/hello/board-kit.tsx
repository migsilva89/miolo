import { BotFace, Button } from '@miolo/ui';
import { useState } from 'react';
import { BoardIcon } from './board-icon';
import styles from './board.module.css';
import { HELLO_GUIDE } from './hello.constants';
import { helloAgo } from './hello.utils';
import type { HELLO_ROUTINES } from './hello.constants';
import type * as HelloSchemas from './hello.schemas';
import type { CardChange, ViewBoardProps } from '@miolo/module-kit';
import type { ReactNode } from 'react';
import type { z } from 'zod';

export function BoardHead({ kind, tone, name, meta }: { kind: 'mail' | 'jira' | 'money' | 'servers'; tone: string; name: string; meta: string }) {
  return (
    <div className={styles.exampleHead}>
      <span className={styles.exampleIcon} data-tone={tone}><BoardIcon kind={kind} /></span>
      <span className={styles.exampleText}>
        <span className={styles.exampleName}>{name}</span>
        <span className={styles.exampleMeta}>{meta}</span>
      </span>
    </div>
  );
}

export function BoardShows({ items }: { items: string[] }) {
  return (
    <ul aria-label="What this example shows" className={styles.shows}>
      {items.map((item) => <li className={styles.show} key={item}>{item}</li>)}
    </ul>
  );
}

export function BoardBot({ bot, data, now, isAsking }: {
  bot: (typeof HELLO_ROUTINES)[keyof typeof HELLO_ROUTINES];
  data: z.infer<typeof HelloSchemas.helloData>;
  now: number;
  isAsking: boolean;
}) {
  const last = data.activity.find((item) => item.bot === bot.name);

  return (
    <aside className={styles.side}>
      <span className={styles.label}>The bot in this space</span>
      <div className={styles.bot}>
        <BotFace
          body={HELLO_GUIDE.face.body}
          color={HELLO_GUIDE.face.color}
          mood={isAsking ? 'asking' : 'resting'}
          size={34}
        />
        <span className={styles.botText}>
          <span className={styles.botName}>{HELLO_GUIDE.name}</span>
          <span className={styles.botAbout}>{bot.about}</span>
          <span className={styles.botEvery}><BoardIcon kind="repeat" /> {bot.name}, {bot.every}</span>
        </span>
      </div>
      {last ? <p className={styles.botLast}>{last.text} · {helloAgo(last.at, now)}</p> : null}
    </aside>
  );
}

export function BoardWaiting({ bot, text, tool, input = {}, expect, question, ask, run, children }: {
  bot: (typeof HELLO_ROUTINES)[keyof typeof HELLO_ROUTINES];
  text: string;
  tool: string;
  input?: Record<string, string>;
  expect?: CardChange[];
  question: string;
  ask: ViewBoardProps['ask'];
  run: ViewBoardProps['run'];
  children?: ReactNode;
}) {
  const [isBusy, setIsBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const act = async () => {
    setIsBusy(true);
    setFailure(null);
    const result = await run(tool, input, { expect });

    setFailure(result.status === 'failed' ? result.reason : null);
    setIsBusy(false);
  };

  return (
    <section aria-label={`${HELLO_GUIDE.name} waits for you`} className={styles.waiting}>
      <div className={styles.waitingHead}>
        <BotFace
          body={HELLO_GUIDE.face.body}
          color={HELLO_GUIDE.face.color}
          mood="asking"
          size={26}
        />
        <span className={styles.waitingText}><b>{HELLO_GUIDE.name}</b> waits for you · {bot.name} · {text}</span>
      </div>
      {children}
      {failure ? <p className={styles.failure}>{failure}</p> : null}
      <div className={styles.waitingActions}>
        <Button
          disabled={isBusy}
          size="sm"
          onClick={() => void act()}
        >Do it</Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => ask(question)}
        >Ask about it</Button>
      </div>
    </section>
  );
}

export function BoardClear({ text }: { text: string }) {
  return <p className={styles.clear}>{text}</p>;
}
