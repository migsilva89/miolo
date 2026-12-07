import { Button, Input } from '@miolo/ui';
import { useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import own from './settings-modules.module.css';

interface SettingsModuleInstallProps {
  isAllowed: boolean;
  onInstalled: () => Promise<void>;
}

export function SettingsModuleInstall({ isAllowed, onInstalled }: SettingsModuleInstallProps) {
  const [url, setUrl] = useState('');
  const [ref, setRef] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const install = async () => {
    setIsBusy(true);
    setProblem(null);

    const { error } = await rpc.modules.install({ url, ref: ref.trim() || null });

    setIsBusy(false);
    setProblem(error);

    if (!error) {
      setUrl('');
      setRef('');
    }

    await onInstalled();
  };

  return (
    <div className={own.form}>
      <p className={own.note}>Miolo copies the repository, checks the module in its own process, and adds it only if it works.</p>
      <Input
        disabled={!isAllowed}
        label="Git link"
        placeholder="https://codeberg.org/someone/miolo-weather.git"
        value={url}
        onChange={(event) => setUrl(event.target.value)}
      />
      <Input
        disabled={!isAllowed}
        label="Branch or tag (optional)"
        placeholder="main"
        value={ref}
        onChange={(event) => setRef(event.target.value)}
      />
      {problem ? <p className={own.problem}>{problem}</p> : null}
      <div className={own.actions}>
        <Button
          disabled={!isAllowed || isBusy || url.trim().length === 0}
          size="sm"
          onClick={() => void install()}
        >{isBusy ? 'Installing…' : 'Install'}</Button>
      </div>
    </div>
  );
}
