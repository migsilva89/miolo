import { INSTANCE_IMPORT_PATH, instanceImportAnswer } from '@miolo/contracts';
import { Button } from '@miolo/ui';
import { Plus, Upload } from 'lucide-react';
import { useEffect, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import styles from '../dialog/dialog.module.css';
import own from './settings-modules.module.css';
import { SettingsSpaceExport } from './settings-space-export';
import { SettingsSpaceImport } from './settings-space-import';
import { SettingsSpacesRemoved } from './settings-spaces-removed';
import type { InstanceImportPreview, InstanceSummary } from '@miolo/contracts';

interface SettingsSpacesProps {
  instances: InstanceSummary[];
  onChanged: () => Promise<void>;
  onOpen: (instanceId: string, editing: boolean) => void;
  onAdd: () => void;
}

export function SettingsSpaces({ instances, onChanged, onOpen, onAdd }: SettingsSpacesProps) {
  const [names, setNames] = useState<Map<string, string>>(new Map());
  const [exporting, setExporting] = useState<InstanceSummary | null>(null);
  const [preview, setPreview] = useState<InstanceImportPreview | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    void rpc.modules.list().then((list) => setNames(new Map(list.map((module) => [module.id, module.name]))), () => undefined);
  }, []);

  const turn = async (instanceId: string, enabled: boolean) => {
    await rpc.instances.setEnabled({ instanceId, enabled });
    await onChanged();
  };

  const pick = async (file: File | undefined) => {
    if (!file) {
      return;
    }

    setNote(null);
    setProblem(null);

    try {
      const response = await fetch(INSTANCE_IMPORT_PATH, { method: 'POST', body: file });
      const answer = instanceImportAnswer.parse(await response.json());

      setPreview(answer.preview);
      setProblem(answer.refusal);
    } catch {
      setProblem('This file could not be read.');
    }
  };

  return (
    <>
      <div className={own.add}>
        <label className={own.pick}>
          <Upload size={14} />
          Import space
          <input
            accept=".miolo"
            aria-label="Import space"
            type="file"
            onChange={(event) => {
              void pick(event.target.files?.[0]);
              event.target.value = '';
            }}
          />
        </label>
        <Button
          size="sm"
          onClick={onAdd}
        >
          <Plus size={14} />
          Add space
        </Button>
      </div>
      {note ? <p className={own.note}>{note}</p> : null}
      {problem ? <p className={own.problem}>{problem}</p> : null}
      <div className={styles.rows}>
        {instances.map((instance) => (
          <div className={styles.rowItem} key={instance.id}>
            <span className={styles.dot} data-level={instance.state.level} />
            <span className={styles.rowText}>
              {instance.label}
              <span>{[instance.enabled ? instance.state.reason || 'On' : 'Off', names.get(instance.module), `${instance.bots.length} ${instance.bots.length === 1 ? 'bot' : 'bots'}`].filter(Boolean).join(' · ')}</span>
            </span>
            <input
              aria-checked={instance.enabled}
              aria-label={`${instance.label} on`}
              checked={instance.enabled}
              className={styles.toggle}
              role="switch"
              type="checkbox"
              onChange={(event) => void turn(instance.id, event.target.checked)}
            />
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setExporting(instance)}
            >Export</Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => onOpen(instance.id, false)}
            >Open</Button>
          </div>
        ))}
      </div>
      {instances.length === 0 ? <p className={styles.text}>No spaces yet.</p> : null}
      <SettingsSpacesRemoved version={instances.length} onChanged={onChanged} />
      {exporting ? (
        <SettingsSpaceExport
          instance={exporting}
          onClose={() => setExporting(null)}
          onDone={(saved) => {
            setExporting(null);
            setNote(saved);
          }}
        />
      ) : null}
      {preview ? (
        <SettingsSpaceImport
          preview={preview}
          onClose={() => setPreview(null)}
          onDone={async (imported) => {
            setPreview(null);
            setNote(imported);
            await onChanged();
          }}
        />
      ) : null}
    </>
  );
}
