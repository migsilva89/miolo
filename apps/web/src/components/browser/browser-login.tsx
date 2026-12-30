import { KeyRound } from 'lucide-react';
import { browserLoginName, browserLoginTell } from './browser-login.utils';
import styles from './browser-pane.module.css';
import { browserTagId } from './browser-tag.utils';
import type * as BrowserTypes from '../../types/browser.types';

interface BrowserLoginProps {
  tab: BrowserTypes.BrowserTab;
}

export function BrowserLogin({ tab }: BrowserLoginProps) {
  const { login, tag } = tab;
  const webviewId = browserTagId(tag);

  if (!login || webviewId === null) {
    return null;
  }

  const skip = (
    <button
      className={styles.loginSkip}
      type="button"
      onClick={() => void browserLoginTell({ do: 'skip', webviewId })}
    >Not now</button>
  );

  if (login.kind === 'fill') {
    return (
      <fieldset
        aria-label="Saved password"
        className={styles.login}
      >
        <KeyRound size={14} />
        <span className={styles.driverText}>Fill in your sign-in for {login.host}</span>
        {login.users.map((user) => (
          <button
            className={styles.takeOver}
            key={user}
            type="button"
            onClick={() => void browserLoginTell({
              do: 'fill',
              webviewId,
              user,
              isSent: false,
            })}
          >{browserLoginName(user)}</button>
        ))}
        {skip}
      </fieldset>
    );
  }

  return (
    <fieldset
      aria-label="Save the password"
      className={styles.login}
    >
      <KeyRound size={14} />
      <span className={styles.driverText}>
        {login.isChange ? 'Update' : 'Save'} the password{login.user ? ` of ${login.user}` : ''} for {login.host}?
      </span>
      <button
        className={styles.takeOver}
        type="button"
        onClick={() => void browserLoginTell({ do: 'save', webviewId })}
      >{login.isChange ? 'Update' : 'Save'}</button>
      {skip}
      {login.isChange ? null : (
        <button
          className={styles.loginSkip}
          type="button"
          onClick={() => void browserLoginTell({ do: 'never', webviewId })}
        >Never for this site</button>
      )}
    </fieldset>
  );
}
