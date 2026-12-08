import { BoardBot, BoardClear, BoardHead, BoardShows, BoardWaiting } from './board-kit';
import styles from './board.module.css';
import { HELLO_ROUTINES } from './hello.constants';
import type * as HelloSchemas from './hello.schemas';
import type { ViewBoardProps } from '@miolo/module-kit';
import type { z } from 'zod';

const SERVERS_FULL = 85;

export function BoardServers({ data, now, ask, run }: { data: z.infer<typeof HelloSchemas.helloData>; now: number; ask: ViewBoardProps['ask']; run: ViewBoardProps['run'] }) {
  const { servers } = data;

  return (
    <div className={styles.tab}>
      <div className={styles.main}>
        <BoardHead
          kind="servers"
          meta={`${servers.machines.length} machines · checked every 5 minutes`}
          name="Servers"
          tone="amber"
        />
        {servers.proposal ? (
          <BoardWaiting
            ask={ask}
            bot={HELLO_ROUTINES.servers}
            question={`Why is ${servers.proposal.name} filling up so fast? Look at the last week.`}
            run={run}
            text={servers.proposal.text}
            tool="hello_server_clean"
          />
        ) : <BoardClear text="Every machine is healthy." />}
        <div className={styles.machines}>
          {servers.machines.map((machine) => (
            <section aria-label={machine.name} className={styles.machine} data-alert={machine.disk >= SERVERS_FULL ? true : undefined} key={machine.name}>
              <span className={styles.machineHead}>
                <span className={styles.dot} data-tone={machine.disk >= SERVERS_FULL ? 'need' : 'good'} />
                <b>{machine.name}</b>
                <span className={styles.machineRole}>{machine.role}</span>
              </span>
              {([['CPU', machine.cpu], ['Memory', machine.memory], ['Disk', machine.disk]] as const).map(([name, value]) => (
                <span className={styles.meter} key={name}>
                  <span className={styles.meterName}>{name}</span>
                  <span className={styles.bar} data-over={value >= SERVERS_FULL ? true : undefined}><span style={{ width: `${value}%` }} /></span>
                  <span className={styles.meterValue}>{value}%</span>
                </span>
              ))}
              <span className={styles.machineUp}>up {machine.up}</span>
            </section>
          ))}
        </div>
        <BoardShows items={['Connects with a key kept in the system store', 'Has its own terminal and browser', 'Calls you only when it matters', 'Never changes a machine without asking']} />
      </div>
      <BoardBot
        bot={HELLO_ROUTINES.servers}
        data={data}
        isAsking={servers.proposal !== null}
        now={now}
      />
    </div>
  );
}
