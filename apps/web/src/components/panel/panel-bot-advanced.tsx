import { BOT_WHEN_BUSY } from '@miolo/contracts';
import { useId, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import styles from './panel-bot-page.module.css';
import { PANEL_WHEN_BUSY } from './panel.constants';
import type * as ContractsTypes from '@miolo/contracts';

interface PanelBotAdvancedProps {
  instanceId: string;
  botId: string;
  draft: ContractsTypes.BotSettings;
  onChange: (change: Partial<ContractsTypes.BotSettings>) => void;
}

export function PanelBotAdvanced({ instanceId, botId, draft, onChange }: PanelBotAdvancedProps) {
  const busyId = useId();
  const [asking, setAsking] = useState(false);
  const [state, setState] = useState<'idle' | 'working' | 'done'>('idle');
  const [failure, setFailure] = useState<string | null>(null);

  const clear = () => {
    setAsking(false);
    setState('working');
    setFailure(null);

    void (async () => {
      try {
        await rpc.bots.clearHistory({ instanceId, botId });
        setState('done');
      } catch (error) {
        setState('idle');
        setFailure(String(error));
      }
    })();
  };

  return (
    <>
      <section>
        <div className={styles.panel}>
          <div className={styles.row}>
            <span className={styles.rowText}>
              <span className={styles.rowTitle} id={busyId}>While busy</span>
              <span className={styles.rowNote}>{PANEL_WHEN_BUSY[draft.whenBusy].note}</span>
            </span>
            <select
              aria-labelledby={busyId}
              className={`${styles.select} ${styles.compact}`}
              value={draft.whenBusy}
              onChange={(event) => onChange({ whenBusy: BOT_WHEN_BUSY.find((mode) => mode === event.target.value) ?? 'followUp' })}
            >
              {BOT_WHEN_BUSY.map((mode) => <option key={mode} value={mode}>{PANEL_WHEN_BUSY[mode].title}</option>)}
            </select>
          </div>
        </div>
      </section>
      <section>
        <div className={styles.panel}>
          <div className={styles.row}>
            <span className={styles.rowText}>
              <span className={styles.rowTitle}>Delete chat history</span>
              <span className={styles.rowNote}>
                {asking ? 'Every message and attachment of this bot is deleted for good, and Usage starts again from zero. Its memories, routines and to-dos stay.' : 'Empties this bot\'s chat. Memories, routines and to-dos stay'}
              </span>
            </span>
            {asking ? null : (
              <button
                className={`${styles.small} ${styles.danger}`}
                disabled={state === 'working'}
                type="button"
                onClick={() => setAsking(true)}
              >Delete…</button>
            )}
          </div>
          {asking ? (
            <div className={`${styles.row} ${styles.actions}`}>
              <button
                className={styles.small}
                type="button"
                onClick={() => setAsking(false)}
              >Cancel</button>
              <button
                className={`${styles.small} ${styles.danger}`}
                type="button"
                onClick={clear}
              >Delete for good</button>
            </div>
          ) : null}
          <div className={styles.row}>
            <span className={styles.rowText}>
              <span className={styles.rowTitle}>{draft.on ? 'Turn off the bot' : 'The bot is off'}</span>
              <span className={styles.rowNote}>Off stops its chat and its routines</span>
            </span>
            <button
              className={styles.small}
              type="button"
              onClick={() => onChange({ on: !draft.on })}
            >{draft.on ? 'Turn off' : 'Turn on'}</button>
          </div>
        </div>
        {state === 'done' ? <output className={styles.hint}>Chat history deleted.</output> : null}
        {failure ? <p className={styles.hint} role="alert">{failure}</p> : null}
      </section>
    </>
  );
}
