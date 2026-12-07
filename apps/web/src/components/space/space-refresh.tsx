import { Tooltip } from '@miolo/ui';
import { RotateCw } from 'lucide-react';
import { rpc } from '../../services/rpc/rpc.client';
import styles from './space-refresh.module.css';
import own from './space-window.module.css';
import type { InstanceSummary } from '@miolo/contracts';

interface SpaceRefreshProps {
  instance: InstanceSummary;
}

export function SpaceRefresh({ instance }: SpaceRefreshProps) {
  if (!instance.refresh) {
    return null;
  }

  const { isRunning } = instance.refresh;

  return (
    <Tooltip content={isRunning ? 'Refreshing…' : 'Refresh now'} side="bottom">
      <button
        aria-label="Refresh now"
        className={`${own.tool} ${styles.refresh}`}
        data-busy={isRunning || undefined}
        disabled={isRunning}
        type="button"
        onClick={() => void rpc.instances.refreshNow({ instanceId: instance.id })}
      ><RotateCw size={14} /></button>
    </Tooltip>
  );
}
