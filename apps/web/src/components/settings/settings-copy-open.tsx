import { Input } from '@miolo/ui';
import { TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import { settingsFailure } from '../../types/settings.types';
import { panelBotFilesWhen } from '../panel/panel-bot-files.utils';
import { SettingsModuleConfirm } from './settings-module-confirm';
import own from './settings-modules.module.css';
import type { BackupPreview } from '@miolo/contracts';

interface SettingsCopyOpenProps {
  preview: BackupPreview;
  onClose: () => void;
  onRestarting: (note: string) => void;
}

export function SettingsCopyOpen({ preview, onClose, onRestarting }: SettingsCopyOpenProps) {
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState(preview.problem);
  const [phrase, setPhrase] = useState('');

  const open = async () => {
    setIsBusy(true);
    setProblem(null);

    try {
      const { safetyCopy } = await rpc.backup.restore({ folder: preview.folder, phrase: preview.hasKeys && phrase ? phrase : null });

      void window.mioloWindow?.tell({ serviceRestart: true }).catch(() => undefined);
      onRestarting(safetyCopy
        ? `Miolo is starting again with the copy. What was here is kept in ${safetyCopy}.`
        : 'Miolo is starting again with the copy.');
    } catch (error) {
      const failure = settingsFailure.safeParse(error);

      setProblem(failure.success ? Object.values(failure.data.data.fields).map((field) => field.message).join(' ') : 'The copy could not be opened.');
      setIsBusy(false);
    }
  };

  const made = preview.createdAt ? panelBotFilesWhen(Date.parse(preview.createdAt)) : null;

  return (
    <SettingsModuleConfirm
      confirm={isBusy ? 'Opening…' : 'Open the copy'}
      isBusy={isBusy || preview.problem !== null}
      title={made ? `Open the copy of ${made}?` : 'Open this copy?'}
      onClose={onClose}
      onConfirm={() => void open()}
    >
      {preview.problem === null ? (
        <p className={own.note}>
          {`It holds ${preview.spaces.length > 0 ? preview.spaces.join(', ') : 'no spaces'}`}
          {preview.bots.length > 0 ? `, with ${preview.bots.join(', ')}.` : ', and no bots.'}
          {` Made by Miolo ${preview.mioloVersion}.`}
        </p>
      ) : null}
      {preview.isHereUsed && preview.problem === null ? (
        <div className={own.warning}>
          <TriangleAlert size={16} />
          <span className={own.warningText}>
            <strong>It replaces what is in this Miolo</strong>
            <span>A copy of what is here now is made first, and the old folder is kept beside the new one. Miolo starts again to open it.</span>
          </span>
        </div>
      ) : null}
      {preview.hasKeys && preview.problem === null ? (
        <Input
          autoComplete="off"
          description="The phrase chosen when this copy was made. Leave it empty to open the copy without its keys."
          label="Phrase"
          type="password"
          value={phrase}
          onChange={(event) => setPhrase(event.target.value)}
        />
      ) : null}
      {preview.problem === null ? <p className={own.note}>Signing in to sites inside each space's browser is not in a copy; sign in again after.</p> : null}
      {problem ? <p className={own.problem}>{problem}</p> : null}
    </SettingsModuleConfirm>
  );
}
