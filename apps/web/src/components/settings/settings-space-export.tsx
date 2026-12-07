import { useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import { settingsFailure } from '../../types/settings.types';
import dialogStyles from '../dialog/dialog.module.css';
import { SettingsModuleConfirm } from './settings-module-confirm';
import own from './settings-modules.module.css';
import type { InstanceSummary } from '@miolo/contracts';

interface SettingsSpaceExportProps {
  instance: InstanceSummary;
  onDone: (note: string) => void;
  onClose: () => void;
}

export function SettingsSpaceExport({ instance, onDone, onClose }: SettingsSpaceExportProps) {
  const [chats, setChats] = useState(true);
  const isOff = !instance.enabled;
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const save = async () => {
    setIsBusy(true);
    setProblem(null);

    try {
      const { path, leftOut } = await rpc.instances.export({ instanceId: instance.id, chats });
      const kept = leftOut.length > 0 ? ` Left out, as keys or as folders a project rebuilds: ${leftOut.join(', ')}.` : '';

      onDone(`${instance.label} saved to ${path}.${kept}`);
    } catch (error) {
      const failure = settingsFailure.safeParse(error);

      setProblem(failure.success ? Object.values(failure.data.data.fields).map((field) => field.message).join(' ') : 'The space could not be saved.');
      setIsBusy(false);
    }
  };

  return (
    <SettingsModuleConfirm
      confirm={isBusy ? 'Exporting…' : 'Export'}
      isBusy={isBusy}
      title={`Export ${instance.label}?`}
      onClose={onClose}
      onConfirm={() => void save()}
    >
      <p className={own.note}>
        One .miolo file in Downloads, with the space&apos;s settings, its bots and their memories, files and data.
        Keys and passwords stay on this computer: so do files whose names look like one, and folders a project
        rebuilds (node_modules, .git, .next).
      </p>
      <label
        aria-label="Keep chats"
        className={own.outside}
      >
        <span className={own.outsideText}>
          <span className={own.name}>Keep chats</span>
          <span className={own.line}>
            {isOff ? 'Turn the space on to leave its chats out.' : 'Turn off to share the set-up without what was said. Routines and to-dos stay either way.'}
          </span>
        </span>
        <input
          aria-checked={chats}
          checked={chats}
          className={dialogStyles.toggle}
          disabled={isOff}
          role="switch"
          type="checkbox"
          onChange={(event) => setChats(event.target.checked)}
        />
      </label>
      {problem ? <p className={own.problem}>{problem}</p> : null}
    </SettingsModuleConfirm>
  );
}
