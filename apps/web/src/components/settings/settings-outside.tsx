import { Button, Skeleton } from '@miolo/ui';
import { Check, Copy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import styles from '../dialog/dialog.module.css';
import outsideStyles from './settings-outside.module.css';
import { settingsOutsideLines } from './settings.utils';
import type { OutsideBot, OutsideSetup } from '@miolo/contracts';

export function SettingsOutside() {
  const [setup, setSetup] = useState<OutsideSetup | null>(null);
  const [bots, setBots] = useState<OutsideBot[]>([]);
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    void rpc.outside.setup().then(setSetup);
    void rpc.outside.bots().then(setBots);
  }, []);

  if (!setup) {
    return (
      <Skeleton
        label="Reading this computer's setup"
        lines={3}
      />
    );
  }

  const copy = async (agent: string, line: string) => {
    await navigator.clipboard.writeText(line).catch(() => undefined);
    setCopied(agent);
  };

  return (
    <>
      <div className={styles.rows}>
        {settingsOutsideLines(setup).map(({ agent, line }) => (
          <div
            className={styles.rowItem}
            key={agent}
          >
            <span className={styles.rowText}>
              {agent}
              <code className={`${styles.mono} ${outsideStyles.line}`}>{line}</code>
            </span>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void copy(agent, line)}
            >
              {copied === agent ? <Check size={14} /> : <Copy size={14} />}
              {copied === agent ? 'Copied' : 'Copy'}
            </Button>
          </div>
        ))}
      </div>
      <p className={styles.text}>
        Run the line once in a terminal. Paseo&apos;s agents run Claude Code or Codex, so they use the same lines. Agents reach Miolo only while it is running.
      </p>
      <div className={styles.head}>
        <h3 className={outsideStyles.title}>Bots that answer outside agents</h3>
        <p className={styles.text}>
          {bots.length === 0
            ? 'None yet. Turn on "Talk with outside agents" in a bot\'s settings, under Permissions.'
            : 'To add or remove one, use "Talk with outside agents" in the bot\'s settings, under Permissions.'}
        </p>
      </div>
      {bots.length > 0 ? (
        <div className={styles.rows}>
          {bots.map((bot) => (
            <div
              className={styles.rowItem}
              key={`${bot.instanceId}/${bot.botId}`}
            >
              <span className={styles.rowText}>
                {bot.name}
                <span>{bot.on ? bot.space : `${bot.space} · turned off`}</span>
              </span>
            </div>
          ))}
        </div>
      ) : null}
    </>
  );
}
