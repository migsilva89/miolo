import { Button } from '@miolo/ui';
import { useEffect, useState } from 'react';
import { browserLoginList, browserLoginName, browserLoginSpaces, browserLoginTell } from '../browser/browser-login.utils';
import styles from '../dialog/dialog.module.css';
import { panelBotFilesWhen } from '../panel/panel-bot-files.utils';
import own from './settings-modules.module.css';
import storage from './settings-storage.module.css';
import type { InstanceSummary, LoginList, LoginMessage } from '@miolo/contracts';

interface SettingsBrowserProps {
  instances: InstanceSummary[];
}

export function SettingsBrowser({ instances }: SettingsBrowserProps) {
  const [saved, setSaved] = useState<LoginList | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [asking, setAsking] = useState<string | null>(null);

  const load = async () => {
    setSaved(await browserLoginList());
    setIsLoaded(true);
  };

  useEffect(() => {
    void browserLoginList().then((list) => {
      setSaved(list);
      setIsLoaded(true);
    });
  }, []);

  const run = async (login: LoginMessage['login']) => {
    await browserLoginTell(login);
    setAsking(null);
    await load();
  };

  if (!isLoaded) {
    return null;
  }

  if (!saved) {
    return <p className={own.problem}>The saved passwords could not be read.</p>;
  }

  return (
    <>
      <h3 className={storage.section}>Saved passwords</h3>
      <p className={own.note}>
        {saved.isAvailable
          ? 'Locked with this computer\'s own key store and shared by all your spaces. Miolo fills one in only when you press it, and no bot ever sees it.'
          : 'This computer has no key store Miolo can use, so passwords cannot be saved.'}
      </p>
      {saved.logins.length === 0 ? <p className={own.note}>None yet. Sign in to a site in a space&apos;s browser and Miolo asks to save it.</p> : null}
      <div className={styles.rows}>
        {saved.logins.map((login) => {
          const id = `${login.origin} ${login.user}`;
          const spaces = browserLoginSpaces(login.spaces, instances);

          return (
            <div className={styles.rowItem} key={id}>
              <span className={styles.rowText}>
                {new URL(login.origin).host}
                <span>{`${browserLoginName(login.user)} · saved ${panelBotFilesWhen(login.savedAt)}`}</span>
                {spaces ? <span>{`Used in ${spaces}`}</span> : null}
              </span>
              {asking === id ? (
                <>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setAsking(null)}
                  >Keep</Button>
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => void run({
                      do: 'remove',
                      origin: login.origin,
                      user: login.user,
                    })}
                  >Remove for good</Button>
                </>
              ) : (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setAsking(id)}
                >Remove</Button>
              )}
            </div>
          );
        })}
      </div>
      {saved.never.length > 0 ? (
        <>
          <h3 className={storage.section}>Never asked</h3>
          <div className={styles.rows}>
            {saved.never.map((origin) => (
              <div className={styles.rowItem} key={origin}>
                <span className={styles.rowText}>{new URL(origin).host}</span>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => void run({ do: 'allow', origin })}
                >Ask again</Button>
              </div>
            ))}
          </div>
        </>
      ) : null}
    </>
  );
}
