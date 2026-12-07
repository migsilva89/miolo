import { Tooltip } from '@miolo/ui';
import { Pencil, Play, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import dialogStyles from '../dialog/dialog.module.css';
import { RoutineEdit } from './routine-edit';
import styles from './routine.module.css';
import { routineScheduleText, routineStatusText } from './routine.utils';
import type { Routine } from '@miolo/contracts';

const ROUTINE_REFRESH_MS = 10_000;

interface RoutineListProps {
  instanceId: string;
  botId: string;
  botName: string;
}

export function RoutineList({ instanceId, botId, botName }: RoutineListProps) {
  const [routines, setRoutines] = useState<Routine[] | null>(null);
  const [editing, setEditing] = useState<Routine | 'new' | null>(null);
  const [now, setNow] = useState(0);
  const [version, setVersion] = useState(0);
  const reload = () => setVersion((current) => current + 1);
  const routineTarget = (routineId: string) => ({ instanceId, botId, routineId });

  useEffect(() => {
    let alive = true;

    const routineLoad = async () => {
      const loaded = await rpc.routines.list({ instanceId, botId }).catch(() => null);

      if (alive && loaded) {
        setRoutines(loaded);
        setNow(Date.now());
      }
    };

    void routineLoad();

    const timer = setInterval(() => void routineLoad(), ROUTINE_REFRESH_MS);

    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [instanceId, botId, version]);

  return (
    <section aria-label="Routines" className={styles.root}>
      <div className={styles.head}>
        <h3 className={styles.title}>Routines</h3>
        <button
          className={styles.add}
          type="button"
          onClick={() => setEditing('new')}
        ><Plus size={12} /> Routine</button>
      </div>
      {routines?.length === 0 ? (
        <p className={styles.empty}>
          No routines yet. Add one here, or ask {botName} in the chat, for example &ldquo;every weekday at 9, list the reviews waiting for me&rdquo;.
        </p>
      ) : null}
      {routines && routines.length > 0 ? (
        <div className={styles.rows}>
          {routines.map((routine) => (
            <div className={styles.row} key={routine.id}>
              <span className={styles.text}>
                {routine.name}
                <span>{routineScheduleText(routine.schedule)}{routine.createdBy ? ` · ${routine.createdBy === 'owner' ? 'by you' : 'by the bot'}` : ''}</span>
                {routine.lastRun?.reason ? (
                  <Tooltip content={routine.lastRun.reason}>
                    <span data-failed={routine.lastRun.status === 'unanswered' || routine.lastRun.status === 'blocked' || Boolean(routine.pausedReason) || undefined}>{routineStatusText(routine, now)}</span>
                  </Tooltip>
                ) : <span data-failed={routine.lastRun?.status === 'unanswered' || routine.lastRun?.status === 'blocked' || Boolean(routine.pausedReason) || undefined}>{routineStatusText(routine, now)}</span>}
              </span>
              <Tooltip content="Run now">
                <button
                  aria-label={`Run ${routine.name} now`}
                  className={styles.icon}
                  disabled={routine.lastRun?.status === 'running' || routine.runRequestedAt !== null}
                  type="button"
                  onClick={() => void rpc.routines.run(routineTarget(routine.id)).then(reload)}
                ><Play size={14} /></button>
              </Tooltip>
              <Tooltip content="Edit">
                <button
                  aria-label={`Edit ${routine.name}`}
                  className={styles.icon}
                  type="button"
                  onClick={() => setEditing(routine)}
                ><Pencil size={14} /></button>
              </Tooltip>
              <Tooltip content="Remove">
                <button
                  aria-label={`Remove ${routine.name}`}
                  className={styles.icon}
                  type="button"
                  onClick={() => void rpc.routines.remove(routineTarget(routine.id)).then(reload)}
                ><Trash2 size={14} /></button>
              </Tooltip>
              <input
                aria-checked={routine.isEnabled}
                aria-label={`${routine.name} on`}
                checked={routine.isEnabled}
                className={dialogStyles.toggle}
                role="switch"
                type="checkbox"
                onChange={(event) => void rpc.routines.update({ ...routineTarget(routine.id), isEnabled: event.target.checked }).then(reload)}
              />
            </div>
          ))}
        </div>
      ) : null}
      {editing ? (
        <RoutineEdit
          routine={editing === 'new' ? null : editing}
          target={{ instanceId, botId }}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            reload();
          }}
        />
      ) : null}
    </section>
  );
}
