import { TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import { SettingsModuleConfirm } from './settings-module-confirm';
import own from './settings-modules.module.css';
import type { InstanceImportPreview } from '@miolo/contracts';

interface SettingsSpaceImportProps {
  preview: InstanceImportPreview;
  onDone: (note: string) => Promise<void>;
  onClose: () => void;
}

export function SettingsSpaceImport({ preview, onDone, onClose }: SettingsSpaceImportProps) {
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState(preview.problem);
  const { module, bots } = preview;
  const unasked = bots.filter((bot) => bot.isUnasked).map((bot) => bot.name);
  const isOtherVersion = module.installed !== null && module.installed !== module.version;

  const add = async () => {
    setIsBusy(true);

    try {
      const added = await rpc.instances.import({ importId: preview.importId });

      await onDone(`${added.label} imported.`);
    } catch {
      setProblem('The space could not be imported.');
      setIsBusy(false);
    }
  };

  return (
    <SettingsModuleConfirm
      confirm={isBusy ? 'Importing…' : 'Import'}
      isBusy={isBusy || problem !== null}
      title={`Import ${preview.label}?`}
      onClose={onClose}
      onConfirm={() => void add()}
    >
      <p className={own.note}>
        A new space made from {module.name ?? module.id}
        {bots.length > 0 ? `, with ${bots.map((bot) => bot.name).join(', ')}` : ', with no bots'}
        {preview.chats ? ' and their chats.' : ', without chats.'}
        {' '}Nothing already here is changed. Keys and passwords are not in the file, so it asks for them again.
      </p>
      {isOtherVersion ? <p className={own.note}>It was made with version {module.version} of the module; this computer has {module.installed}.</p> : null}
      <div className={own.warning}>
        <TriangleAlert size={16} />
        <span className={own.warningText}>
          <strong>Import only spaces you trust</strong>
          <span>
            Its bots keep their instructions and routines, and work here as they did there.
            {unasked.length > 0 ? ` ${unasked.join(', ')} can act without asking.` : ''}
          </span>
        </span>
      </div>
      {problem ? <p className={own.problem}>{problem}</p> : null}
    </SettingsModuleConfirm>
  );
}
