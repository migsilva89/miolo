import { BotFace, SegmentedControl, Skeleton } from '@miolo/ui';
import { useState } from 'react';
import { BoardJira } from './board-jira';
import { BoardMachines } from './board-machines';
import { BoardMail } from './board-mail';
import { BoardMoney } from './board-money';
import { BoardReading } from './board-reading';
import { BoardServers } from './board-servers';
import { BoardToday } from './board-today';
import { BoardYours } from './board-yours';
import styles from './board.module.css';
import { HELLO_BOTS, HELLO_EXAMPLES } from './hello.constants';
import { helloData } from './hello.schemas';
import { helloWaiting } from './hello.utils';
import type { ViewBoardProps } from '@miolo/module-kit';

const HELLO_TABS = ['mail', 'jira', 'money', 'servers', 'machines', 'reading', 'today', 'yours'] as const;

const HELLO_DIRECTIONS = new Map([['machines', 'Machines'], ['reading', 'Reading'], ['today', 'Today']]);

export default function HelloBoard({ data, changedAt, ask, run }: ViewBoardProps) {
  const [tab, setTab] = useState<(typeof HELLO_TABS)[number]>('mail');
  const [now] = useState(() => Date.now());
  const parsed = helloData.safeParse(data);

  if (!parsed.success) {
    return (
      <Skeleton
        label="Setting up the tour"
        lines={6}
      />
    );
  }

  const tour = parsed.data;
  const waiting = helloWaiting(tour, tour.hidden);
  const shown = HELLO_TABS.filter((id) => id === 'yours' || HELLO_DIRECTIONS.has(id) || !tour.hidden.includes(id));
  const current = shown.includes(tab) ? tab : 'yours';
  const props = { data: tour, now, ask, run, changedAt };

  const labelOf = (id: string) => HELLO_EXAMPLES.find((example) => example.value === id)?.label ?? id;
  const dot = (id: string) => (waiting.some((item) => item.example === labelOf(id)) ? <span className={styles.tabDot} /> : null);

  return (
    <div className={styles.board}>
      <header className={styles.intro}>
        <h2 className={styles.title}>A space is anything you want looked after.</h2>
        <p className={styles.about}>
          Each space keeps one part of your life together: its data, its accounts and the bots that work in it, day and
          night. Here are four examples on made-up data, working for real. Yours can be anything.
        </p>
        <p className={styles.facts}>
          <span className={styles.fact}>
            <span className={styles.faces}>
              {Object.values(HELLO_BOTS).map((bot) => (
                <BotFace
                  body={bot.face.body}
                  color={bot.face.color}
                  key={bot.name}
                  mood="resting"
                  size={20}
                />
              ))}
            </span>
            <span><b>{Object.keys(HELLO_BOTS).length}</b> bots at work</span>
          </span>
          <span className={styles.fact}>
            <span className={styles.dot} data-tone={waiting.length > 0 ? 'need' : 'good'} />
            <span><b>{waiting.length}</b> waiting for you</span>
          </span>
        </p>
      </header>
      <SegmentedControl
        label="Example spaces"
        options={shown.map((id) => {
          if (id === 'yours') {
            return { value: id, label: 'Your own' };
          }

          const direction = HELLO_DIRECTIONS.get(id);

          return direction ? { value: id, label: direction } : { value: id, label: labelOf(id), accessory: dot(id) };
        })}
        value={current}
        onValueChange={(next) => setTab(HELLO_TABS.find((id) => id === next) ?? 'mail')}
      />
      {current === 'mail' ? <BoardMail {...props} /> : null}
      {current === 'jira' ? <BoardJira {...props} /> : null}
      {current === 'money' ? <BoardMoney {...props} /> : null}
      {current === 'servers' ? <BoardServers {...props} /> : null}
      {current === 'machines' ? <BoardMachines /> : null}
      {current === 'reading' ? <BoardReading /> : null}
      {current === 'today' ? <BoardToday /> : null}
      {current === 'yours' ? <BoardYours /> : null}
      <button
        className={styles.restart}
        type="button"
        onClick={() => void run('hello_restart')}
      >Start the tour over</button>
    </div>
  );
}
