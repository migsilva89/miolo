import { UPDATE_RELEASES_REPOSITORY } from '@miolo/contracts';
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from '@miolo/ui';
import { useState } from 'react';
import { useWindowUpdate } from '../../hooks/use-window-update';
import styles from './home-update.module.css';

const HOME_UPDATE_CHANGELOG = `https://github.com/${UPDATE_RELEASES_REPOSITORY}/releases`;

export function HomeUpdate() {
  const { version, notes, restart } = useWindowUpdate();
  const [isRestarting, setIsRestarting] = useState(false);

  if (!version) {
    return null;
  }

  const restartNow = () => {
    setIsRestarting(true);
    restart();
  };

  if (isRestarting) {
    return <div className={styles.update}><span aria-hidden="true" className={styles.dot} />Restarting…</div>;
  }

  return (
    <Popover>
      <PopoverAnchor asChild>
        <div className={styles.update}>
          <span aria-hidden="true" className={styles.dot} />
          Miolo has an update
          <span aria-hidden="true" className={styles.sep}>·</span>
          <PopoverTrigger className={styles.news}>What's new</PopoverTrigger>
          <span aria-hidden="true" className={styles.sep}>·</span>
          <button
            aria-label={`Miolo ${version} is ready. Restart to update.`}
            className={styles.action}
            type="button"
            onClick={restartNow}
          >Restart</button>
        </div>
      </PopoverAnchor>
      <PopoverContent
        align="end"
        aria-label={`What's new in Miolo ${version}`}
        side="bottom"
      >
        <div className={styles.panel}>
          <header>
            <strong className={styles.title}>What's new in {version}</strong>
            <p className={styles.sub}>Ready to install</p>
          </header>
          {notes.map((note) => (
            <section className={styles.version} key={note.version}>
              {notes.length > 1 && <h4 className={styles.number}>{note.version}</h4>}
              <ul className={styles.list}>
                {note.headlines.map((headline) => <li key={headline}>{headline}</li>)}
              </ul>
            </section>
          ))}
          <footer className={styles.foot}>
            <a
              className={styles.link}
              href={HOME_UPDATE_CHANGELOG}
              rel="noreferrer"
              target="_blank"
            >Full changelog ↗</a>
            <button
              className={styles.restart}
              type="button"
              onClick={restartNow}
            >Restart to update</button>
          </footer>
        </div>
      </PopoverContent>
    </Popover>
  );
}
