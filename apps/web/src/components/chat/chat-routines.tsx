import { Popover, PopoverContent, PopoverTrigger, Tooltip } from '@miolo/ui';
import { Clock, X } from 'lucide-react';
import styles from './chat-routines.module.css';
import type { BotWait } from '@miolo/contracts';

interface ChatRoutinesProps {
  botName: string;
  routines: BotWait[];
  onSkip: (waitId: string) => void;
}

export function ChatRoutines({ botName, routines, onSkip }: ChatRoutinesProps) {
  const sorted = [...routines].sort((a, b) => a.since - b.since);
  const next = sorted.at(0);

  const chatRoutineTime = (at: number): string => {
    const when = new Date(at);
    const time = when.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    return when.toDateString() === new Date().toDateString() ? time : `${when.toLocaleDateString([], { weekday: 'short' })} ${time}`;
  };

  if (!next) {
    return null;
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          aria-label={`${botName}'s next routines`}
          className={styles.chip}
          type="button"
        >
          <Clock aria-hidden size={13} />
          {chatRoutineTime(next.since)}
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        aria-label={`${botName}'s next routines`}
        side="bottom"
      >
        <div className={styles.panel}>
          <p className={styles.title}>Next routines</p>
          <ol className={styles.list}>
            {sorted.map((routine) => (
              <li className={styles.item} key={routine.id}>
                <span className={styles.name} title={routine.label}>{routine.label.replace(/^Routine /u, '')}</span>
                <span className={styles.when}>{chatRoutineTime(routine.since)}</span>
                {routine.canCancel ? (
                  <Tooltip content="Skip the next run" side="top">
                    <button
                      aria-label={`Skip the next run of ${routine.label}`}
                      className={styles.skip}
                      type="button"
                      onClick={() => onSkip(routine.id)}
                    ><X size={12} /></button>
                  </Tooltip>
                ) : null}
              </li>
            ))}
          </ol>
        </div>
      </PopoverContent>
    </Popover>
  );
}
