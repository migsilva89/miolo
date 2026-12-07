import { Button, Input, Skeleton } from '@miolo/ui';
import { useEffect, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import { settingsFailure } from '../../types/settings.types';
import styles from './panel-sign-in.module.css';
import type { SignInOptions, SignInSession } from '@miolo/contracts';

const PANEL_SIGN_IN_POLL_MS = 2000;

interface PanelSignInProps {
  instanceId: string;
  field: string;
  description: string | undefined;
  isSet: boolean;
  onSaved: () => Promise<void>;
}

export function PanelSignIn({ instanceId, field, description, isSet, onSaved }: PanelSignInProps) {
  const [options, setOptions] = useState<SignInOptions | null>(null);
  const [session, setSession] = useState<SignInSession | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [pasting, setPasting] = useState(false);
  const [token, setToken] = useState('');
  const pending = session?.status === 'pending';

  useEffect(() => {
    void rpc.settings.signIn.options({ instanceId, key: field }).then(setOptions);
  }, [instanceId, field, isSet]);

  useEffect(() => {
    if (!pending) {
      return undefined;
    }

    const panelSignInCheck = async () => {
      const next = await rpc.settings.signIn.session({ instanceId });

      setSession(next);

      if (next?.status === 'done') {
        await onSaved();
      }
    };

    const timer = setInterval(() => void panelSignInCheck(), PANEL_SIGN_IN_POLL_MS);

    return () => clearInterval(timer);
  }, [pending, instanceId, onSaved]);

  const attempt = async (action: () => Promise<void>) => {
    try {
      setFailure(null);
      await action();
    } catch (error) {
      const fields = settingsFailure.safeParse(error);

      setFailure(fields.success ? Object.values(fields.data.data.fields).map((item) => item.message).join(' ') : String(error));
    }
  };

  const start = async () => {
    const started = await rpc.settings.signIn.start({ instanceId, key: field });

    setSession(started);
    await rpc.system.openUrl({ url: started.verificationUri });
  };

  const useFound = async () => {
    await rpc.settings.signIn.useFound({ instanceId, key: field });
    await onSaved();
  };

  const saveToken = async () => {
    await rpc.secrets.set({
      instanceId,
      key: field,
      value: token.trim(),
    });
    setToken('');
    setPasting(false);
    await onSaved();
  };

  const signOut = async () => {
    await rpc.secrets.set({
      instanceId,
      key: field,
      value: null,
    });
    await onSaved();
  };

  if (!options) {
    return (
      <Skeleton
        label="Checking the account"
        lines={2}
      />
    );
  }

  const showToken = pasting || (!options.deviceFlow && !options.found);

  return (
    <div className={styles.signIn}>
      {isSet ? (
        <span className={styles.actions}>
          {options.account ? (
            <span className={styles.status}>Connected as <strong>{options.account}</strong></span>
          ) : <span className={styles.error}>Saved, but {options.name} does not accept it. Sign out and try again.</span>}
          <Button
            size="sm"
            type="button"
            variant="ghost"
            onClick={() => void attempt(signOut)}
          >Sign out</Button>
        </span>
      ) : null}
      {!isSet && description ? <span className={styles.status}>{description}</span> : null}
      {!isSet && options.found && !pending ? (
        <span className={styles.found}>
          <span>Found <strong>{options.found}</strong> on this computer.</span>
          <Button
            size="sm"
            type="button"
            variant="secondary"
            onClick={() => void attempt(useFound)}
          >Use it</Button>
        </span>
      ) : null}
      {pending ? (
        <div className={styles.code}>
          <span>Enter this code on the page that opened:</span>
          <strong className={styles.userCode}>{session.userCode}</strong>
          <a
            href={session.verificationUri}
            rel="noreferrer"
            target="_blank"
          >{session.verificationUri}</a>
          <Button
            size="sm"
            type="button"
            variant="ghost"
            onClick={() => void rpc.settings.signIn.cancel({ instanceId }).then(() => setSession(null))}
          >Cancel</Button>
        </div>
      ) : null}
      {!isSet && options.deviceFlow && !pending ? (
        <Button
          type="button"
          onClick={() => void attempt(start)}
        >Sign in with {options.name}</Button>
      ) : null}
      {!isSet && !pending && showToken ? (
        <span className={styles.token}>
          <Input
            label="Token"
            placeholder="••••••"
            type="password"
            value={token}
            onChange={(event) => setToken(event.target.value)}
          />
          <Button
            disabled={token.trim() === ''}
            size="sm"
            type="button"
            onClick={() => void attempt(saveToken)}
          >Save token</Button>
        </span>
      ) : null}
      {!isSet && !pending && !showToken ? (
        <button
          className={styles.link}
          type="button"
          onClick={() => setPasting(true)}
        >Paste a token instead</button>
      ) : null}
      {session && !pending && session.reason ? <p className={styles.error}>{session.reason}</p> : null}
      {failure ? <p className={styles.error}>{failure}</p> : null}
    </div>
  );
}
