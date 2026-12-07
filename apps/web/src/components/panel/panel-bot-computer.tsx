import { useEffect, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import styles from './panel-bot-page.module.css';
import { PANEL_COMPUTER_PANES } from './panel.constants';
import type { BotComputerStatus, BotTarget } from '@miolo/contracts';

const PANEL_BOT_COMPUTER_POLL_MS = 3_000;

interface PanelBotComputerProps {
  target: BotTarget;
}

export function PanelBotComputer({ target: { instanceId, botId } }: PanelBotComputerProps) {
  const [status, setStatus] = useState<BotComputerStatus | null>(null);

  useEffect(() => {
    const panelBotComputerRead = () => {
      void rpc.bots.computerStatus({ instanceId, botId }).then(setStatus, () => undefined);
    };

    panelBotComputerRead();

    const timer = setInterval(panelBotComputerRead, PANEL_BOT_COMPUTER_POLL_MS);

    return () => clearInterval(timer);
  }, [instanceId, botId]);

  if (!status || status.state === 'off') {
    return null;
  }

  if (status.state !== 'missing') {
    const note = {
      starting: 'Getting the computer driver ready (one download the first time)…',
      ready: 'Ready: the driver is running and has the permissions it needs.',
      failed: status.reason ?? 'The computer driver is not running.',
    }[status.state];

    return <p className={styles.rowFailure} data-state={status.state}>{note}</p>;
  }

  return (
    <>
      {status.missing.map((pane) => (
        <div className={styles.row} key={pane}>
          <span className={styles.rowText}>
            <span className={styles.rowTitle}>{PANEL_COMPUTER_PANES[pane].title}</span>
            <span className={styles.rowNote}>{PANEL_COMPUTER_PANES[pane].note}</span>
          </span>
          <button
            className={styles.small}
            type="button"
            onClick={() => void rpc.bots.computerSettings({
              instanceId,
              botId,
              pane,
            })}
          >Open System Settings</button>
        </div>
      ))}
    </>
  );
}
