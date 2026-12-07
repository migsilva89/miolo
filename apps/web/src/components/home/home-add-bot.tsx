import { BOT_BODIES, BOT_COLORS, BOT_NO_SPACE } from '@miolo/contracts';
import { ChevronLeft, X } from 'lucide-react';
import { useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import styles from './home-add.module.css';
import { homeNewBot } from './home.utils';
import type { BotTarget, InstanceSummary } from '@miolo/contracts';

interface HomeAddBotProps {
  instances: InstanceSummary[];
  onBack: () => void;
  onClose: () => void;
  onMade: (bot: BotTarget) => Promise<void>;
}

export function HomeAddBot({ instances, onBack, onClose, onMade }: HomeAddBotProps) {
  const [name, setName] = useState('');
  const [place, setPlace] = useState(BOT_NO_SPACE);
  const [isMaking, setIsMaking] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const spaces = instances.filter((instance) => instance.id !== BOT_NO_SPACE);
  const places = [{ id: BOT_NO_SPACE, label: 'On its own', hint: 'Looks after several spaces' }, ...spaces.map((space) => ({ id: space.id, label: `In ${space.label}`, hint: `Uses ${space.label}'s tools` }))];

  const make = async () => {
    const trimmed = name.trim();

    if (!trimmed) {
      return;
    }

    setIsMaking(true);
    setFailure(null);

    try {
      const taken = new Set(instances.find((instance) => instance.id === place)?.bots.map((bot) => bot.face.color));

      const made = await rpc.bots.create({
        instanceId: place,
        values: homeNewBot(trimmed, { body: BOT_BODIES[0], color: BOT_COLORS.find((color) => !taken.has(color)) ?? 'grey' }),
      });

      await onMade({ instanceId: place, botId: made.botId });
    } catch (error) {
      setFailure(error instanceof Error ? error.message : String(error));
      setIsMaking(false);
    }
  };

  return (
    <form
      className={styles.step}
      onSubmit={(event) => {
        event.preventDefault();
        void make();
      }}
    >
      <div className={styles.head}>
        <button
          aria-label="Back"
          className={styles.back}
          type="button"
          onClick={onBack}
        ><ChevronLeft size={18} /></button>
        <h2 className={styles.title}>Add a bot</h2>
        <button
          aria-label="Close"
          className={styles.close}
          type="button"
          onClick={onClose}
        ><X size={15} /></button>
      </div>
      <p className={styles.lead}>Give it a name and choose where it lives. Its face, model and instructions can be changed in its settings afterwards.</p>
      <label className={styles.section}>
        <span className={styles.sectionTitle}>Name</span>
        <input
          // oxlint-disable-next-line jsx-a11y/no-autofocus -- the owner opened this step to type the bot's name.
          autoFocus
          className={styles.field}
          placeholder="e.g. Watcher"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <div className={styles.section}>
        <span className={styles.sectionTitle}>Where it lives</span>
        <div className={styles.places}>
          {places.map((option) => (
            <button
              aria-pressed={option.id === place}
              className={styles.place}
              key={option.id}
              type="button"
              onClick={() => setPlace(option.id)}
            >{option.label}<span>{option.hint}</span></button>
          ))}
        </div>
      </div>
      {failure ? <p className={styles.failure}>{failure}</p> : null}
      <div className={styles.actions}>
        <button
          className={styles.secondary}
          type="button"
          onClick={onClose}
        >Cancel</button>
        <button
          className={styles.primary}
          disabled={!name.trim() || isMaking}
          type="submit"
        >Create and open its chat</button>
      </div>
    </form>
  );
}
