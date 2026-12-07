import { useRpcLine } from '../../hooks/use-rpc-line';
import { rpcLineCheck } from '../../services/rpc/rpc.utils';
import styles from './mobile-line.module.css';

const MOBILE_LINE_LABEL = { connected: 'Connected', reconnecting: 'Reconnecting…', offline: 'Not reachable' } as const;

export function MobileLinePill() {
  const line = useRpcLine();

  return (
    <output
      className={styles.pill}
      data-line={line}
    >
      <span className={styles.led} />
      {MOBILE_LINE_LABEL[line]}
    </output>
  );
}

export function MobileLineNotice() {
  const line = useRpcLine();

  if (line === 'connected') {
    return null;
  }

  if (line === 'reconnecting') {
    return (
      <output className={styles.banner}>
        <span className={styles.spin} />
        Reconnecting to your computer…
      </output>
    );
  }

  return (
    <div className={styles.away} role="alert">
      <strong className={styles.awayTitle}><span className={styles.led} data-line="offline" />Your computer cannot be reached</strong>
      <span className={styles.awayText}>Check that it is awake and that Tailscale is on in both.</span>
      <button
        className={styles.retry}
        type="button"
        onClick={rpcLineCheck}
      >Try again</button>
    </div>
  );
}
