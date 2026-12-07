import { BotFace, Dialog, DialogContent } from '@miolo/ui';
import { useRef, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import frame from '../dialog/dialog-frame.module.css';
import styles from './home-search.module.css';
import type { BotSearchHit, InstanceSummary } from '@miolo/contracts';

interface HomeSearchProps {
  open: boolean;
  instances: InstanceSummary[];
  onClose: () => void;
  onPick: (hit: BotSearchHit) => void;
}

export function HomeSearch({ open, instances, onClose, onPick }: HomeSearchProps) {
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<BotSearchHit[] | null>(null);
  const latest = useRef('');

  const search = async (text: string) => {
    setQuery(text);
    latest.current = text;

    if (text.trim().length < 2) {
      setHits(null);

      return;
    }

    const found = await rpc.bots.search({ query: text }).catch(() => []);

    if (latest.current === text) {
      setHits(found);
    }
  };

  const faceOf = (hit: BotSearchHit) => instances.find((instance) => instance.id === hit.instanceId)?.bots.find((bot) => bot.id === hit.botId)?.face;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          onClose();
        }
      }}
    >
      <DialogContent
        className={`${frame.frame} ${styles.search}`}
        overlayClassName={frame.backdrop}
        title="Search every chat"
      >
        <input
          aria-label="Search every chat"
          className={styles.field}
          placeholder="Search every chat"
          value={query}
          onChange={(event) => void search(event.target.value)}
        />
        <ul className={styles.hits}>
          {(hits ?? []).map((hit) => {
            const face = faceOf(hit);

            return (
              <li key={`${hit.instanceId}/${hit.botId}/${hit.entryId}`}>
                <button
                  className={styles.hit}
                  type="button"
                  onClick={() => onPick(hit)}
                >
                  {face ? (
                    <BotFace
                      body={face.body}
                      color={face.color}
                      mood="resting"
                      size={20}
                    />
                  ) : null}
                  <span className={styles.text}>
                    <strong>{hit.role === 'user' ? `You to ${hit.botName}` : hit.botName}</strong>
                    <span>{hit.excerpt}</span>
                  </span>
                </button>
              </li>
            );
          })}
          {hits?.length === 0 ? <li className={styles.none}>Nothing found.</li> : null}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
