import { SPACE_BUILDER } from '@miolo/contracts';
import { BotFace, Button, ModuleIcon } from '@miolo/ui';
import { LayoutGrid, Sparkles } from 'lucide-react';
import styles from './welcome-space.module.css';
import { WELCOME_CUSTOM } from './welcome.constants';
import type { ModuleSummary } from '@miolo/contracts';

interface WelcomeSpaceProps {
  example: ModuleSummary | null;
  isLoading: boolean;
  chosenId: string | null;
  onChoose: (moduleId: string) => void;
  onBrowse: () => void;
}

export function WelcomeSpace({ example, isLoading, chosenId, onChoose, onBrowse }: WelcomeSpaceProps) {
  return (
    <div className={styles.cards}>
      {isLoading ? (
        <span
          data-loading
          aria-label="Looking for the example space"
          className={styles.card}
        >
          <span className={styles.icon} />
          <span className={styles.bar} />
          <span className={styles.bar} />
        </span>
      ) : (
        <button
          aria-pressed={example !== null && example.id === chosenId}
          className={styles.card}
          disabled={example === null}
          type="button"
          onClick={() => example && onChoose(example.id)}
        >
          {example && example.bots.length > 0 ? (
            <span className={styles.face}>
              {example.bots.map((bot) => (
                <BotFace
                  body={bot.face.body}
                  color={bot.face.color}
                  key={bot.name}
                  mood="resting"
                  size={22}
                />
              ))}
            </span>
          ) : null}
          <span className={styles.icon}>
            {example ? (
              <ModuleIcon
                icon={example.icon}
                name={example.name}
                size={22}
              />
            ) : null}
          </span>
          <b className={styles.name}>{example?.name ?? 'Example space'}</b>
          <span className={styles.line}>{example?.description ?? 'The example space is not installed on this computer.'}</span>
        </button>
      )}
      <button
        aria-pressed={chosenId === WELCOME_CUSTOM}
        className={styles.card}
        type="button"
        onClick={() => onChoose(WELCOME_CUSTOM)}
      >
        <span className={styles.face}>
          <BotFace
            body={SPACE_BUILDER.face.body}
            color={SPACE_BUILDER.face.color}
            mood="resting"
            size={22}
          />
        </span>
        <span className={styles.icon}><Sparkles size={20} /></span>
        <b className={styles.name}>Create your own</b>
        <span className={styles.line}>Tell the Space Builder bot what you want watched, like your mail or a folder, and it builds the space with you.</span>
      </button>
      <button
        className={styles.card}
        type="button"
        onClick={onBrowse}
      >
        <span className={styles.icon}><LayoutGrid size={20} /></span>
        <b className={styles.name}>Browse spaces</b>
        <span className={styles.line}>Every kind of space Miolo found on this computer, ready to add.</span>
      </button>
    </div>
  );
}

interface WelcomeSpaceBrowseProps {
  modules: ModuleSummary[];
  busyId: string | null;
  onAdd: (module: ModuleSummary) => void;
}

export function WelcomeSpaceBrowse({ modules, busyId, onAdd }: WelcomeSpaceBrowseProps) {
  if (modules.length === 0) {
    return <p className={styles.empty}>No other kinds of space are installed yet. Create your own instead.</p>;
  }

  return (
    <div className={styles.browse}>
      {modules.map((module) => (
        <div className={styles.item} key={module.id}>
          <span className={styles.iconSmall}>
            <ModuleIcon
              icon={module.icon}
              name={module.name}
              size={18}
            />
          </span>
          <span className={styles.itemText}>
            <b>{module.name}</b>
            <small>{module.description}</small>
          </span>
          <Button
            disabled={busyId !== null}
            size="sm"
            variant="secondary"
            onClick={() => onAdd(module)}
          >{busyId === module.id ? 'Adding…' : 'Add'}</Button>
        </div>
      ))}
    </div>
  );
}

interface WelcomeSpaceCardProps {
  module: ModuleSummary;
}

export function WelcomeSpaceCard({ module }: WelcomeSpaceCardProps) {
  return (
    <div className={styles.chosen}>
      <span className={styles.icon}>
        <ModuleIcon
          icon={module.icon}
          name={module.name}
          size={22}
        />
      </span>
      <b className={styles.name}>{module.name}</b>
      <span className={styles.about}>{module.description}</span>
      {module.example ? <span className={styles.example}>For example: <em>“{module.example}”</em></span> : null}
    </div>
  );
}
