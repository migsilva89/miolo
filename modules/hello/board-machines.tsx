import { Button, Dialog, DialogClose, DialogContent, Gauge, LineChart, SegmentedControl, Skeleton, Sparkline, Tooltip, UsageMeter } from '@miolo/ui';
import { useState } from 'react';
import styles from './board-machines.module.css';
import { BoardSample } from './board-sample';
import { MACHINES_SAMPLE } from './hello.samples';
import type { helloSampleState } from './hello.schemas';
import type { z } from 'zod';

const MACHINES_VERB = { App: 'Move to Trash', Worktree: 'Move to Trash', Container: 'Remove', Process: 'Stop' } as const;

const MACHINES_DONE = { App: 'In the Trash', Worktree: 'In the Trash', Container: 'Removed', Process: 'Stopped' } as const;

const MACHINES_TONE_WORD = { ok: 'fine', bad: 'needs you', person: 'waiting for you' } as const;

const MACHINES_TRACE = { width: 84, height: 22 } as const;

function MachinesLamp({ tone, label }: { tone: string; label: string }) {
  return (
    <Tooltip content={label}>
      <span className={styles.lamp} data-tone={tone}><span className={styles.hidden}>{label}</span></span>
    </Tooltip>
  );
}

function MachinesTrace({ values }: { values: readonly number[] }) {
  const top = Math.max(...values);
  const bottom = Math.min(...values);
  const span = top - bottom || 1;
  const step = MACHINES_TRACE.width / (values.length - 1);
  const points = values.map((value, index) => `${(index * step).toFixed(1)},${(MACHINES_TRACE.height - 2 - ((value - bottom) / span) * (MACHINES_TRACE.height - 4)).toFixed(1)}`);
  const [lastX = '0', lastY = '0'] = points.at(-1)?.split(',') ?? [];

  return (
    <svg aria-hidden="true" className={styles.trace} height={MACHINES_TRACE.height} viewBox={`0 0 ${MACHINES_TRACE.width} ${MACHINES_TRACE.height}`} width={MACHINES_TRACE.width}>
      <polyline points={points.join(' ')} />
      <circle cx={lastX} cy={lastY} r="2" />
    </svg>
  );
}

function MachinesBar({ used, limit, unit }: { used: number; limit: number; unit: string }) {
  const share = used / limit;
  let tone = 'calm';

  if (share >= 0.85) {
    tone = 'bad';
  } else if (share >= 0.7) {
    tone = 'warm';
  }

  return (
    <span className={styles.bar}>
      <span className={styles.track}><span className={styles.fill} data-tone={tone} style={{ width: `${Math.round(share * 100)}%` }} /></span>
      <span className={styles.num}>{unit === '%' ? `${used} %` : `${Math.round(share * 100)} %`}</span>
    </span>
  );
}

function MachinesStrip({ onCleanup }: { onCleanup: () => void }) {
  const pi = MACHINES_SAMPLE.rack[0];
  const { disk } = MACHINES_SAMPLE.strip;

  return (
    <section aria-label="Figures" className={styles.strip}>
      <div className={styles.cell} data-lead>
        <UsageMeter
          label={`Disk · ${disk.machine}`}
          limit={disk.limit}
          segments={disk.parts.map(([id, label, value]) => ({ id, label, value }))}
          unit="GB"
          warnAt={85}
        />
      </div>
      <div className={styles.cell}>
        <Sparkline
          area
          change="+6 since 18:00"
          data={[...pi.temp]}
          label={pi.name}
          tone="warning"
          value={`${pi.temp.at(-1) ?? 0} °C`}
        />
      </div>
      <div className={styles.cell}>
        <p className={styles.cellLabel}>Print · bracket-v3</p>
        <p className={styles.cellFigure}><span className={styles.num}>62</span><span className={styles.unit}>%</span></p>
        <span className={styles.track}><span className={styles.fill} data-tone="person" style={{ width: '62%' }} /></span>
        <p className={styles.cellNote}>paused · 1 h 10 left</p>
      </div>
      <div className={styles.cell}>
        <p className={styles.cellLabel}>Memory · mac-studio</p>
        <p className={styles.cellFigure}><span className={styles.num}>11.4</span><span className={styles.unit}>of 16 GB</span></p>
        <MachinesBar limit={16} unit="GB" used={11.4} />
        <p className={styles.cellNote}>swap 0.4 GB · no pressure</p>
      </div>
      <div className={styles.cell}>
        <p className={styles.cellLabel}>Can go</p>
        <p className={styles.cellFigure}><span className={styles.num}>28.5</span><span className={styles.unit}>GB</span></p>
        <p className={styles.cellNote}>{MACHINES_SAMPLE.cleanup.length} things, nothing removed without you</p>
        <Button size="sm" variant="secondary" onClick={onCleanup}>Clean up</Button>
      </div>
    </section>
  );
}

function MachinesDetail({ machine }: { machine: (typeof MACHINES_SAMPLE.rack)[number] }) {
  const isPrinter = machine.name === 'printer';
  const now = machine.temp.at(-1) ?? 0;
  const before = machine.temp.at(-7) ?? now;
  const share = Math.round((machine.meter.used / machine.meter.limit) * 100);
  let heat = 'calm';

  if (now >= (isPrinter ? 250 : 75)) {
    heat = 'bad';
  } else if (now >= (isPrinter ? 200 : 60)) {
    heat = 'warm';
  }

  return (
    <section aria-label={`${machine.name} in detail`} className={styles.detail}>
      <header className={styles.detailHead}>
        <MachinesLamp label={machine.state} tone={machine.tone} />
        <b className={styles.detailName}>{machine.name}</b>
        <span className={styles.role}>{machine.role}</span>
        <span className={styles.detailState} data-tone={machine.tone}>{MACHINES_TONE_WORD[machine.tone]}</span>
      </header>
      <div className={styles.detailTop}>
        {isPrinter ? (
          <Gauge detail="1 h 10 left" label="Job done" tone="accent" value={share} />
        ) : (
          <Gauge
            decimals={1}
            detail="checked 21:58"
            label="Disk used"
            limit={machine.meter.limit * 0.85}
            max={machine.meter.limit}
            thresholds={[{ from: machine.meter.limit * 0.7, tone: 'warning', label: 'filling' }, { from: machine.meter.limit * 0.85, tone: 'danger', label: 'nearly full' }]}
            ticks={10}
            unit={machine.meter.unit}
            value={machine.meter.used}
            variant="precise"
          />
        )}
        <dl className={styles.facts}>
          <div>
            <dt>{isPrinter ? 'Nozzle' : 'Temperature'}</dt>
            <dd className={styles.reading} data-tone={heat}>
              <span className={styles.num}>{now}</span><span className={styles.unit}>°C</span>
              <small>{now - before >= 0 ? '+' : ''}{now - before} in 6 h</small>
            </dd>
          </div>
          <div><dt>Up</dt><dd className={styles.num}>{machine.uptime}</dd></div>
          <div><dt>State</dt><dd>{machine.state}</dd></div>
        </dl>
      </div>
      <LineChart
        data={MACHINES_SAMPLE.strip.hours.map((hour, index) => ({
          key: hour,
          label: `${hour}:00`,
          values: { temp: machine.temp[index], load: machine.load[index] },
        }))}
        height={150}
        label="Last 24 hours"
        series={[{ key: 'temp', label: 'Temperature °C' }, { key: 'load', label: 'Load %', dashed: true }]}
      />
      {machine.backups.length > 0 ? (
        <div className={styles.runs}>
          <span className={styles.cellLabel}>Night backups, last 14</span>
          <span className={styles.runLamps}>
            {machine.backups.map((run, index) => <span className={styles.run} data-tone={run} key={`${machine.name}${String(index)}`} />)}
          </span>
        </div>
      ) : null}
      <ul className={styles.services}>
        {machine.services.map(([name, value, tone]) => (
          <li key={name}>
            <span className={styles.lamp} data-tone={tone} />
            <span>{name}</span>
            <span className={styles.serviceValue}>{value}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function MachinesNow({ state, onCleanup }: { state: z.infer<typeof helloSampleState>; onCleanup: () => void }) {
  const [chosen, setChosen] = useState<string>(MACHINES_SAMPLE.rack[0].name);
  const machine = MACHINES_SAMPLE.rack.find((candidate) => candidate.name === chosen) ?? MACHINES_SAMPLE.rack[0];

  if (state === 'loading') {
    return (
      <div className={styles.panel}>
        <Skeleton label="Reading the machines" lines={6} />
      </div>
    );
  }

  if (state === 'empty') {
    return (
      <div className={styles.quiet}>
        <p>No machines yet. Add the first one, with its address, in the space&apos;s settings.</p>
        <Button size="sm" variant="secondary">Open settings</Button>
      </div>
    );
  }

  return (
    <>
      {state === 'error' ? (
        <div className={styles.fault}>
          <MachinesLamp label="pi-hall did not answer" tone="bad" />
          <p>
            <b>pi-hall did not answer</b> over SSH at <span className={styles.num}>21:58</span>: connection refused.
            Its readings below are from <span className={styles.num}>21:53</span>.
          </p>
          <Button size="sm" variant="secondary">Check again</Button>
        </div>
      ) : null}
      <MachinesStrip onCleanup={onCleanup} />
      <div className={styles.split}>
        <div className={styles.column}>
          <section aria-label="Needs you" className={styles.panel}>
            {MACHINES_SAMPLE.needs.map((need) => (
              <div className={styles.need} key={need.machine}>
                <MachinesLamp label={`${need.machine}: ${need.value}`} tone={need.tone} />
                <b className={styles.name}>{need.machine}</b>
                <span className={styles.value}>{need.what} {need.value}</span>
                <span className={styles.since}>since <span className={styles.num}>{need.since}</span></span>
                <Button className={need.tone === 'bad' ? styles.act : undefined} size="sm" variant={need.tone === 'bad' ? 'primary' : 'secondary'}>{need.action}</Button>
              </div>
            ))}
          </section>
          <section aria-label="Rack" className={styles.rack}>
            <p className={styles.cellLabel}>Rack · {MACHINES_SAMPLE.rack.length} machines, {MACHINES_SAMPLE.rack.filter((item) => item.tone === 'ok').length} fine</p>
            <div className={styles.panel}>
              {MACHINES_SAMPLE.rack.map((item) => (
                <button aria-pressed={item.name === machine.name} className={styles.machine} data-tone={item.tone} key={item.name} type="button" onClick={() => setChosen(item.name)}>
                  <MachinesLamp label={`${item.name}: ${MACHINES_TONE_WORD[item.tone]}`} tone={item.tone} />
                  <b className={styles.name}>{item.name}</b>
                  <span className={styles.role}>{item.role}</span>
                  <MachinesBar limit={item.meter.limit} unit={item.meter.unit} used={item.meter.used} />
                  <MachinesTrace values={item.load} />
                </button>
              ))}
            </div>
          </section>
          <section aria-label="Left running" className={styles.rack}>
            <p className={styles.cellLabel}>Left running · {MACHINES_SAMPLE.running.length}, over a day old</p>
            <div className={styles.panel}>
              {MACHINES_SAMPLE.running.map((process) => (
                <div className={styles.process} key={process.name}>
                  <MachinesLamp label={`${process.name}: ${process.age}`} tone="person" />
                  <span className={styles.file}>{process.name}</span>
                  <span className={styles.where}>{process.where} · {process.age}</span>
                  <span className={styles.size}>{process.size}</span>
                  <Button size="sm" variant="secondary">Stop</Button>
                </div>
              ))}
            </div>
          </section>
        </div>
        <MachinesDetail machine={machine} />
      </div>
    </>
  );
}

function MachinesCleanup({ state }: { state: z.infer<typeof helloSampleState> }) {
  const [asking, setAsking] = useState<(typeof MACHINES_SAMPLE.cleanup)[number] | null>(null);
  const [done, setDone] = useState<string[]>([]);

  if (state === 'loading') {
    return (
      <div className={styles.panel}>
        <Skeleton label="Looking for what can go" lines={4} />
      </div>
    );
  }

  if (state === 'empty') {
    return (
      <div className={styles.quiet}>
        <p>Nothing to clean up. The last look was at <span className={styles.num}>{MACHINES_SAMPLE.checkedAt}</span>.</p>
      </div>
    );
  }

  return (
    <>
      <p className={styles.lead}>
        <span className={styles.figure}>{MACHINES_SAMPLE.cleanupTotal}</span> can go. Nothing is removed until you say so; apps go to the Trash.
      </p>
      {state === 'error' ? (
        <div className={styles.fault}>
          <MachinesLamp label="OrbStack did not answer" tone="bad" />
          <p><b>OrbStack did not answer</b>, so its containers are missing from this list.</p>
          <Button size="sm" variant="secondary">Check again</Button>
        </div>
      ) : null}
      <section aria-label="Can go" className={styles.panel}>
        {MACHINES_SAMPLE.cleanup.filter((item) => state !== 'error' || item.kind !== 'Container').map((item) => (
          <div className={styles.item} data-done={done.includes(item.name) ? true : undefined} key={item.name}>
            <span className={styles.kind}>{item.kind}</span>
            <span className={styles.file}>{item.name}</span>
            <span className={styles.where}>{item.where} · {item.age}</span>
            <span className={styles.size}>{item.size}</span>
            {done.includes(item.name)
              ? <span className={styles.doneText}>{MACHINES_DONE[item.kind]}</span>
              : <Button size="sm" variant="secondary" onClick={() => setAsking(item)}>{MACHINES_VERB[item.kind]}</Button>}
          </div>
        ))}
      </section>
      <Dialog open={asking !== null} onOpenChange={(isOpen) => (isOpen ? undefined : setAsking(null))}>
        {asking ? (
          <DialogContent
            description={`${asking.size}, ${asking.where}. ${asking.kind === 'Process' ? 'It can be started again later.' : 'You can take it back until the Trash is emptied.'}`}
            title={`${MACHINES_VERB[asking.kind]}: ${asking.name}?`}
          >
            <div className={styles.confirm}>
              <DialogClose asChild><Button size="sm" variant="secondary">Keep it</Button></DialogClose>
              <Button
                className={styles.act}
                size="sm"
                variant="primary"
                onClick={() => {
                  setDone((before) => [...before, asking.name]);
                  setAsking(null);
                }}
              >{MACHINES_VERB[asking.kind]}</Button>
            </div>
          </DialogContent>
        ) : null}
      </Dialog>
    </>
  );
}

export function BoardMachines() {
  const [view, setView] = useState<'now' | 'cleanup'>('now');
  const [state, setState] = useState<z.infer<typeof helloSampleState>>('full');
  const needs = state === 'error' ? MACHINES_SAMPLE.needs.length + 1 : MACHINES_SAMPLE.needs.length;

  return (
    <div className={styles.root} data-style="lit-graphite">
      <header className={styles.status}>
        {state === 'full' || state === 'error' ? (
          <h3 className={styles.state} data-tone="bad"><span className={styles.num}>{needs}</span> need you</h3>
        ) : <h3 className={styles.state}>{state === 'loading' ? 'Reading…' : 'Nothing to watch yet'}</h3>}
        <p className={styles.checked}>
          checked <span className={styles.num}>{MACHINES_SAMPLE.checkedAt}</span> · next <span className={styles.num}>{MACHINES_SAMPLE.nextAt}</span>
        </p>
      </header>
      <SegmentedControl
        label="Machines view"
        options={[{ value: 'now', label: 'Now' }, { value: 'cleanup', label: `Clean up · ${MACHINES_SAMPLE.cleanupTotal}` }]}
        value={view}
        onValueChange={(next) => setView(next === 'cleanup' ? 'cleanup' : 'now')}
      />
      {view === 'now' ? <MachinesNow state={state} onCleanup={() => setView('cleanup')} /> : <MachinesCleanup state={state} />}
      <footer className={styles.foot}>
        <span>Design example · sample data</span>
        <BoardSample value={state} onChange={setState} />
      </footer>
    </div>
  );
}
