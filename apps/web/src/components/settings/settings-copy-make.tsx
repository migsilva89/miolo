import { BACKUP_PHRASE_MIN } from '@miolo/contracts';
import { Button, Input } from '@miolo/ui';
import { useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import { settingsFailure } from '../../types/settings.types';
import { SettingsModuleConfirm } from './settings-module-confirm';
import own from './settings-modules.module.css';
import { settingsCanPickFolder, settingsPickFolder, settingsSize } from './settings.utils';

interface SettingsCopyMakeProps {
  onClose: () => void;
  onDone: (note: string) => void;
}

export function SettingsCopyMake({ onClose, onDone }: SettingsCopyMakeProps) {
  const [folder, setFolder] = useState('');
  const [phrase, setPhrase] = useState('');
  const [again, setAgain] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const hasPhrase = phrase.length > 0;
  const isPhraseReady = !hasPhrase || (phrase.length >= BACKUP_PHRASE_MIN && again === phrase);

  const make = async () => {
    setIsBusy(true);
    setProblem(null);

    try {
      const made = await rpc.backup.make({ folder: folder.trim(), phrase: hasPhrase ? phrase : null });
      const keys = made.keys === null ? 'without keys' : `with ${made.keys} keys and the model sign-ins, locked by your phrase`;

      onDone(`Copy made, ${keys}: ${made.path} (${made.files} files, ${settingsSize(made.bytes)}).`);
    } catch (error) {
      const failure = settingsFailure.safeParse(error);

      setProblem(failure.success ? Object.values(failure.data.data.fields).map((field) => field.message).join(' ') : 'The copy could not be made.');
      setIsBusy(false);
    }
  };

  return (
    <SettingsModuleConfirm
      confirm={isBusy ? 'Copying…' : 'Make the copy'}
      isBusy={isBusy || folder.trim() === '' || !isPhraseReady}
      title="Make a copy"
      onClose={onClose}
      onConfirm={() => void make()}
    >
      <p className={own.note}>Every space, bot, chat and memory, in a new folder inside the one you choose.</p>
      {settingsCanPickFolder() ? (
        <div className={own.add}>
          <span className={own.note}>{folder || 'No folder yet'}</span>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => void settingsPickFolder().then((picked) => setFolder(picked ?? folder))}
          >Choose…</Button>
        </div>
      ) : (
        <Input
          label="Folder"
          placeholder="/Volumes/Disk"
          value={folder}
          onChange={(event) => setFolder(event.target.value)}
        />
      )}
      <Input
        autoComplete="new-password"
        description={`Optional. With a phrase (at least ${BACKUP_PHRASE_MIN} characters) the copy also carries the keys and the model sign-ins, to move to another computer. Miolo cannot recover the phrase.`}
        label="Phrase"
        type="password"
        value={phrase}
        onChange={(event) => setPhrase(event.target.value)}
      />
      {hasPhrase ? (
        <Input
          autoComplete="new-password"
          error={again.length > 0 && again !== phrase ? 'The two phrases are not the same.' : undefined}
          label="Phrase again"
          type="password"
          value={again}
          onChange={(event) => setAgain(event.target.value)}
        />
      ) : null}
      {problem ? <p className={own.problem}>{problem}</p> : null}
    </SettingsModuleConfirm>
  );
}
