import { BOT_NO_SPACE } from '@miolo/contracts';
import { useEffect, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import styles from './panel-bot-page.module.css';
import type { BotSettings, InstanceSummary } from '@miolo/contracts';

interface PanelBotSpacesProps {
  instanceId: string;
  draft: BotSettings;
  onChange: (change: Partial<BotSettings>) => void;
}

export function PanelBotSpaces({ instanceId, draft, onChange }: PanelBotSpacesProps) {
  const [spaces, setSpaces] = useState<InstanceSummary[] | null>(null);

  useEffect(() => {
    let active = true;

    void rpc.instances.list().then((listed) => {
      if (active) {
        setSpaces(listed.filter((space) => space.id !== BOT_NO_SPACE && space.enabled));
      }
    }, () => undefined);

    return () => {
      active = false;
    };
  }, []);

  const toggle = (spaceId: string) => onChange({
    spaces: draft.spaces.includes(spaceId) ? draft.spaces.filter((id) => id !== spaceId) : [...draft.spaces, spaceId],
  });

  return (
    <section>
      <h3 className={styles.groupTitle}>Spaces it manages</h3>
      <div className={styles.panel}>
        {spaces?.map((space) => (
          <label className={styles.row} key={space.id}>
            <input
              aria-label={space.label}
              checked={space.id === instanceId || draft.spaces.includes(space.id)}
              className={styles.check}
              disabled={space.id === instanceId}
              type="checkbox"
              onChange={() => toggle(space.id)}
            />
            <span className={styles.rowText}><span className={styles.rowTitle}>{space.label}</span></span>
            <span className={styles.side}>{space.id === instanceId ? 'its own space' : space.module}</span>
          </label>
        ))}
        {spaces?.length === 0 ? <p className={styles.empty}>No spaces are on.</p> : null}
      </div>
      <p className={styles.hint}>It uses the tools and secrets of every space it manages, and can talk to any bot either way.</p>
    </section>
  );
}
