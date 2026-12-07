import { Button, Input } from '@miolo/ui';
import { useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import own from './settings-modules.module.css';

interface SettingsModuleFolderProps {
  onAdded: () => Promise<void>;
}

export function SettingsModuleFolder({ onAdded }: SettingsModuleFolderProps) {
  const [folder, setFolder] = useState('');
  const [problem, setProblem] = useState<string | null>(null);

  const add = async () => {
    setProblem(null);
    await rpc.modules.addFolder({ dir: folder }).then(async () => {
      setFolder('');
      await onAdded();
    }, () => setProblem('That folder does not exist.'));
  };

  return (
    <div className={own.form}>
      <p className={own.note}>A folder that holds module folders, like ~/miolo-modules. Miolo adds every module inside it.</p>
      <Input
        label="Folder"
        placeholder="~/miolo-modules"
        value={folder}
        onChange={(event) => setFolder(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && folder.trim().length > 0) {
            void add();
          }
        }}
      />
      {problem ? <p className={own.problem}>{problem}</p> : null}
      <div className={own.actions}>
        <Button
          disabled={folder.trim().length === 0}
          size="sm"
          onClick={() => void add()}
        >Add</Button>
      </div>
    </div>
  );
}
