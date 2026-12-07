import { BotFace, ModuleIcon } from '@miolo/ui';
import { ChevronLeft, X } from 'lucide-react';
import { useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import styles from './home-add.module.css';
import { homeNewBot } from './home.utils';
import type { InstanceSummary, ModuleSummary } from '@miolo/contracts';

const HOME_ADD_PARTS = {
  card: { tag: 'Card', line: 'A card on the home screen' },
  board: { tag: 'Board', line: 'A Board with its details' },
  peek: { tag: 'Mini Board', line: 'A mini Board under its card' },
  tools: { tag: 'Tools', line: 'Tools its bots can use' },
  notes: { tag: 'Notes', line: 'Notes in the brain' },
  signin: { tag: 'Sign-in', line: 'A sign-in to your account' },
  data: { tag: 'Data', line: 'Its own data, kept up to date' },
} satisfies Record<ModuleSummary['parts'][number], { tag: string; line: string }>;

interface HomeAddSpaceProps {
  modules: ModuleSummary[];
  instances: InstanceSummary[];
  onBack: () => void;
  onClose: () => void;
  onAdded: (instanceId: string) => Promise<void>;
}

export function HomeAddSpace({ modules, instances, onBack, onClose, onAdded }: HomeAddSpaceProps) {
  const counts = new Map<string, number>();

  for (const instance of instances) {
    counts.set(instance.module, (counts.get(instance.module) ?? 0) + 1);
  }

  const open = (module: ModuleSummary) => !module.single || !counts.has(module.id);
  const first = modules.find(open) ?? null;
  const [chosenId, setChosenId] = useState(first?.id ?? null);
  const chosen = modules.find((module) => module.id === chosenId) ?? null;
  const [label, setLabel] = useState(first?.name ?? '');
  const [skipped, setSkipped] = useState<Set<string>>(new Set());
  const [isAdding, setIsAdding] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const picked = chosen?.bots.filter((bot) => !skipped.has(bot.name)) ?? [];

  const choose = (module: ModuleSummary) => {
    setChosenId(module.id);
    setLabel(module.name);
    setSkipped(new Set());
  };

  const add = async () => {
    if (!chosen) {
      return;
    }

    setIsAdding(true);
    setFailure(null);

    try {
      const added = await rpc.instances.add({ module: chosen.id, label: label.trim() || chosen.name });

      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;

      await Promise.all(picked.map(async (bot) => {
        const { botId } = await rpc.bots.create({
          instanceId: added.id,
          values: homeNewBot(bot.name, bot.face, { instructions: bot.instructions, permission: bot.permission }),
        });

        await Promise.all(bot.routines.map(async (routine) => rpc.routines.create({
          instanceId: added.id,
          botId,
          name: routine.name,
          prompt: routine.prompt,
          schedule: { kind: 'cron', expression: routine.cron, timezone },
          isEnabled: true,
        })));
      }));

      await onAdded(added.id);
    } catch (error) {
      setFailure(error instanceof Error ? error.message : String(error));
      setIsAdding(false);
    }
  };

  const botWord = picked.length === 1 ? 'bot' : 'bots';

  return (
    <div className={styles.split}>
      <div className={styles.pick}>
        <div className={styles.head}>
          <button
            aria-label="Back"
            className={styles.back}
            type="button"
            onClick={onBack}
          ><ChevronLeft size={18} /></button>
          <h2 className={styles.title}>Add a space</h2>
        </div>
        <p className={styles.lead}>A space connects Miolo to one thing of yours. Pick the kind; you can add the same kind twice, for two accounts.</p>
        <span className={styles.label}>Kinds of space</span>
        {modules.length === 0 ? <p className={styles.empty}>No kinds of space are installed yet.</p> : null}
        <div className={styles.kinds}>
          {modules.map((module) => {
            const count = counts.get(module.id) ?? 0;

            return (
              <button
                aria-pressed={module.id === chosenId}
                className={styles.kind}
                disabled={!open(module)}
                key={module.id}
                type="button"
                onClick={() => choose(module)}
              >
                <span className={styles.kindTop}>
                  <span className={styles.icon}><ModuleIcon icon={module.icon} name={module.name} /></span>
                  <span className={styles.kindName}>{module.name}</span>
                  {count > 0 ? <span className={styles.count}>{count} added</span> : null}
                </span>
                <p className={styles.kindText}>{module.description}</p>
                <span className={styles.tags}>
                  {module.parts.map((part) => <span className={styles.tag} key={part}>{HOME_ADD_PARTS[part].tag}</span>)}
                  {module.bots.length > 0 ? <span className={styles.tag}>{module.bots.length} {module.bots.length === 1 ? 'bot' : 'bots'}</span> : null}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <div className={styles.detail}>
        <div className={styles.detailHead}>
          {chosen ? (
            <>
              <span className={styles.icon}>
                <ModuleIcon
                  icon={chosen.icon}
                  name={chosen.name}
                  size={24}
                />
              </span>
              <span>
                <span className={styles.detailName}>{chosen.name}</span>
                <span className={styles.detailText}>{chosen.description}</span>
              </span>
            </>
          ) : <span className={styles.detailText}>Pick a kind of space.</span>}
          <button
            aria-label="Close"
            className={styles.close}
            type="button"
            onClick={onClose}
          ><X size={15} /></button>
        </div>
        {chosen && chosen.parts.length > 0 ? (
          <div className={styles.section}>
            <h3 className={styles.sectionTitle}>What it brings</h3>
            <ul className={styles.brings}>{chosen.parts.map((part) => <li key={part}>{HOME_ADD_PARTS[part].line}</li>)}</ul>
          </div>
        ) : null}
        {chosen && chosen.bots.length > 0 ? (
          <div className={styles.section}>
            <h3 className={styles.sectionTitle}>Suggested bots</h3>
            {chosen.bots.map((bot) => (
              <label className={styles.bot} key={bot.name}>
                <BotFace
                  body={bot.face.body}
                  color={bot.face.color}
                  mood="resting"
                  size={20}
                />
                <span className={styles.botText}>
                  {bot.name}
                  <span>{bot.about ?? bot.instructions}</span>
                  {bot.routines.map((routine) => <span key={routine.name}>Brings a routine: {routine.name}</span>)}
                </span>
                <input
                  checked={!skipped.has(bot.name)}
                  type="checkbox"
                  onChange={(event) => {
                    const next = new Set(skipped);

                    if (event.target.checked) {
                      next.delete(bot.name);
                    } else {
                      next.add(bot.name);
                    }

                    setSkipped(next);
                  }}
                />
              </label>
            ))}
          </div>
        ) : null}
        {chosen ? (
          <label className={styles.section}>
            <span className={styles.sectionTitle}>Name</span>
            <input
              className={styles.field}
              value={label}
              onChange={(event) => setLabel(event.target.value)}
            />
          </label>
        ) : null}
        {failure ? <p className={styles.failure}>{failure}</p> : null}
        <div className={styles.actions}>
          <button
            className={styles.secondary}
            type="button"
            onClick={onClose}
          >Cancel</button>
          <button
            className={styles.primary}
            disabled={!chosen || isAdding}
            type="button"
            onClick={() => void add()}
          >{picked.length > 0 ? `Add space and ${picked.length} ${botWord}` : 'Add space'}</button>
        </div>
      </div>
    </div>
  );
}
