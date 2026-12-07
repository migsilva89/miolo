import { Button } from '@miolo/ui';
import { TriangleAlert } from 'lucide-react';
import own from './settings-modules.module.css';

interface SettingsModuleAllowProps {
  isSaved: boolean;
  isRunning: boolean;
  onAllow: () => void;
}

export function SettingsModuleAllow({ isSaved, isRunning, onAllow }: SettingsModuleAllowProps) {
  if (isSaved && !isRunning) {
    return <p className={own.note}>Modules from outside Miolo are on. Restart Miolo to start them.</p>;
  }

  return (
    <div
      className={own.warning}
      data-calm={isSaved || undefined}
    >
      <TriangleAlert size={16} />
      <span className={own.warningText}>
        <strong>Modules from outside Miolo run with your access</strong>
        <span>
          They run in a process of their own, with Miolo&apos;s access to your files, the network and your keys.
          Turn this on only for modules you trust.
        </span>
      </span>
      {isSaved ? null : (
        <Button
          size="sm"
          variant="secondary"
          onClick={onAllow}
        >Turn on</Button>
      )}
    </div>
  );
}
