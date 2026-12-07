import { Button, Dialog, DialogContent, Input, SegmentedControl } from '@miolo/ui';
import { X } from 'lucide-react';
import { useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import frame from '../dialog/dialog-frame.module.css';
import styles from './routine.module.css';
import { routineLocalInput } from './routine.utils';
import type * as ContractsTypes from '@miolo/contracts';

const ROUTINE_NEW_IN_MS = 60 * 60 * 1000;

const ROUTINE_KINDS = [
  { value: 'once', label: 'Once' },
  { value: 'interval', label: 'Every' },
  { value: 'cron', label: 'Cron' },
];

interface RoutineEditProps {
  routine: ContractsTypes.Routine | null;
  target?: { instanceId: string; botId: string };
  onClose: () => void;
  onSaved: () => void;
}

export function RoutineEdit({ routine, target, onClose, onSaved }: RoutineEditProps) {
  // oxlint-disable-next-line react-extra/hook-use-state -- the time the form opened is set once and never changes.
  const [now] = useState(() => Date.now());
  const schedule = routine?.schedule ?? { kind: 'once', runAt: now + ROUTINE_NEW_IN_MS };
  const [name, setName] = useState(routine?.name ?? '');
  const [prompt, setPrompt] = useState(routine?.prompt ?? '');
  const [kind, setKind] = useState<ContractsTypes.RoutineSchedule['kind']>(schedule.kind);
  const [runAt, setRunAt] = useState(schedule.kind === 'once' ? routineLocalInput(schedule.runAt) : '');
  const [minutes, setMinutes] = useState(schedule.kind === 'interval' ? String(schedule.minutes) : '60');
  const [expression, setExpression] = useState(schedule.kind === 'cron' ? schedule.expression : '0 9 * * 1-5');
  const timezone = schedule.kind === 'cron' ? schedule.timezone : Intl.DateTimeFormat().resolvedOptions().timeZone;
  const [failure, setFailure] = useState<string | null>(null);

  const routineSchedule = (): ContractsTypes.RoutineSchedule => {
    if (kind === 'once') {
      return { kind, runAt: new Date(runAt).getTime() };
    }

    return kind === 'interval' ? { kind, minutes: Number(minutes) } : { kind, expression, timezone };
  };

  const save = async () => {
    try {
      setFailure(null);

      if (routine) {
        await rpc.routines.update({
          instanceId: routine.instanceId,
          botId: routine.botId,
          routineId: routine.id,
          name,
          prompt,
          schedule: routineSchedule(),
        });
      } else if (target) {
        await rpc.routines.create({
          ...target,
          name,
          prompt,
          schedule: routineSchedule(),
          isEnabled: true,
        });
      }

      onSaved();
    } catch {
      setFailure('Check the name, what to do and the time.');
    }
  };

  const heading = routine ? 'Edit routine' : 'New routine';

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
    >
      <DialogContent
        bare
        className={`${frame.frame} ${styles.dialog}`}
        overlayClassName={frame.backdrop}
        title={heading}
      >
        <header className={styles.head}>
          <h2 className={styles.title}>{heading}</h2>
          <button
            aria-label="Close"
            className={styles.icon}
            type="button"
            onClick={onClose}
          ><X size={14} /></button>
        </header>
        <Input
          label="Name"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <label className={styles.field}>
          What to do
          <textarea
            className={styles.textarea}
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
          />
        </label>
        <div className={styles.field}>
          When
          <SegmentedControl
            label="When"
            options={ROUTINE_KINDS}
            value={kind}
            onValueChange={(value) => setKind(value === 'once' || value === 'interval' ? value : 'cron')}
          />
          {kind === 'once' ? (
            <input
              aria-label="Date and time"
              className={styles.time}
              type="datetime-local"
              value={runAt}
              onChange={(event) => setRunAt(event.target.value)}
            />
          ) : null}
          {kind === 'interval' ? (
            <span className={styles.inline}>
              <input
                aria-label="Minutes"
                className={styles.time}
                inputMode="numeric"
                value={minutes}
                onChange={(event) => setMinutes(event.target.value)}
              />
              minutes
            </span>
          ) : null}
          {kind === 'cron' ? (
            <span className={styles.inline}>
              <input
                aria-label="Cron expression"
                className={styles.time}
                value={expression}
                onChange={(event) => setExpression(event.target.value)}
              />
              {timezone}
            </span>
          ) : null}
        </div>
        {failure ? <p className={styles.error}>{failure}</p> : null}
        <footer className={styles.foot}>
          <Button
            size="sm"
            variant="secondary"
            onClick={onClose}
          >Cancel</Button>
          <Button size="sm" onClick={() => void save()}>Save</Button>
        </footer>
      </DialogContent>
    </Dialog>
  );
}
