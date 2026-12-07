import { useEffect, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import styles from './dialog.module.css';
import type { ProviderPiLogins } from '@miolo/contracts';

interface DialogPiLoginsProps {
  onChanged: () => void;
}

export function DialogPiLogins({ onChanged }: DialogPiLoginsProps) {
  const [state, setState] = useState<ProviderPiLogins | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    void rpc.providers.piLogins().then(setState, () => undefined);
  }, []);

  if (!state?.isAvailable) {
    return null;
  }

  const change = async (isOn: boolean) => {
    setFailure(null);

    try {
      setState(await rpc.providers.setPiLogins({ isOn }));
      onChanged();
    } catch {
      setFailure('Miolo could not switch its logins.');
    }
  };

  return (
    <>
      <div className={styles.rows}>
        <div className={styles.rowItem}>
          <span className={styles.rowText}>
            Use Pi's logins
            <span>Shares the logins of Pi on this computer, so signing in once works for both. Off uses Miolo's own.</span>
          </span>
          <input
            aria-checked={state.isOn}
            aria-label="Use Pi's logins"
            checked={state.isOn}
            className={styles.toggle}
            role="switch"
            type="checkbox"
            onChange={(event) => void change(event.target.checked)}
          />
        </div>
      </div>
      {failure ? <p className={styles.error}>{failure}</p> : null}
    </>
  );
}
