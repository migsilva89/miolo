import { BOT_COLORS, instanceTint } from '@miolo/contracts';
import { BotFace, SegmentedControl } from '@miolo/ui';
import { useState } from 'react';
import { useModuleViews } from '../../hooks/use-module-views';
import { rpc } from '../../services/rpc/rpc.client';
import styles from './panel-bot-page.module.css';
import { PanelCardRefresh } from './panel-card-refresh';
import type { InstanceSummary, InstanceTintInput } from '@miolo/contracts';

interface PanelCardProps {
  instance: InstanceSummary;
  onChanged: () => Promise<void>;
}

export function PanelCard({ instance, onChanged }: PanelCardProps) {
  const views = useModuleViews();
  const [name, setName] = useState(instance.label);
  const [shortName, setShortName] = useState(instance.shortLabel ?? '');
  const [folder, setFolder] = useState(instance.folder ?? '');
  const [folderProblem, setFolderProblem] = useState<string | null>(null);

  const rename = async () => {
    if (name.trim().length === 0 || name.trim() === instance.label) {
      return;
    }

    await rpc.instances.rename({ instanceId: instance.id, label: name.trim() });
    await onChanged();
  };

  const renameShort = async () => {
    if (shortName.trim() === (instance.shortLabel ?? '')) {
      return;
    }

    await rpc.instances.rename({ instanceId: instance.id, shortLabel: shortName.trim() || null });
    await onChanged();
  };

  const turn = async (enabled: boolean) => {
    await rpc.instances.setEnabled({ instanceId: instance.id, enabled });
    await onChanged();
  };

  const placeFolder = async () => {
    if (folder.trim() === (instance.folder ?? '')) {
      return;
    }

    try {
      await rpc.instances.folder({ instanceId: instance.id, folder: folder.trim() || null });
      setFolderProblem(null);
      await onChanged();
    } catch {
      setFolderProblem('There is no folder there');
    }
  };

  const paint = async (colour: InstanceSummary['colour']) => {
    await rpc.instances.colour({ instanceId: instance.id, colour });
    await onChanged();
  };

  const botColour = instance.bots.at(0)?.face.color ?? null;
  const shown = instance.colour ?? botColour;

  const setTint = async (tint: Omit<InstanceTintInput, 'instanceId'>) => {
    await rpc.instances.tint({ instanceId: instance.id, ...tint });
    await onChanged();
  };

  const showPeek = async (isOn: boolean) => {
    await rpc.instances.peek({ instanceId: instance.id, isPeekOn: isOn });
    await onChanged();
  };

  return (
    <div className={styles.panel}>
      <form
        className={styles.row}
        onSubmit={(event) => {
          event.preventDefault();
          void rename();
        }}
      >
        <label className={styles.rowText} htmlFor={`${instance.id}-name`}><span className={styles.rowTitle}>Name</span></label>
        <input
          className={styles.input}
          id={`${instance.id}-name`}
          value={name}
          onBlur={() => void rename()}
          onChange={(event) => setName(event.target.value)}
        />
      </form>
      <form
        className={styles.row}
        onSubmit={(event) => {
          event.preventDefault();
          void renameShort();
        }}
      >
        <label className={styles.rowText} htmlFor={`${instance.id}-short-name`}>
          <span className={styles.rowTitle}>Short name</span>
          <span className={styles.rowNote}>Shown under its icon in the sidebar; empty means its name</span>
        </label>
        <input
          className={styles.input}
          id={`${instance.id}-short-name`}
          maxLength={24}
          value={shortName}
          onBlur={() => void renameShort()}
          onChange={(event) => setShortName(event.target.value)}
        />
      </form>
      <form
        className={styles.row}
        onSubmit={(event) => {
          event.preventDefault();
          void placeFolder();
        }}
      >
        <label className={styles.rowText} htmlFor={`${instance.id}-folder`}>
          <span className={styles.rowTitle}>Folder</span>
          <span className={styles.rowNote}>{folderProblem ?? 'Its terminals open here; empty means your home folder'}</span>
        </label>
        <input
          className={styles.input}
          id={`${instance.id}-folder`}
          placeholder="~/Projects/…"
          value={folder}
          onBlur={() => void placeFolder()}
          onChange={(event) => setFolder(event.target.value)}
        />
      </form>
      <div className={styles.row}>
        <span className={styles.rowText}>
          <span className={styles.rowTitle}>Colour</span>
          <span className={styles.rowNote}>{instance.colour === null ? 'Taken from its first bot' : 'Tints its card on the home screen'}</span>
        </span>
        <span className={styles.swatches}>
          {BOT_COLORS.map((colour) => (
            <button
              aria-label={colour}
              aria-pressed={shown === colour}
              className={styles.swatch}
              key={colour}
              type="button"
              onClick={() => void paint(colour === botColour ? null : colour)}
            >
              <BotFace
                body="circle"
                color={colour}
                mood="resting"
                size={20}
              />
            </button>
          ))}
        </span>
      </div>
      <label className={styles.row}>
        <span className={styles.rowText}>
          <span className={styles.rowTitle}>Colour on the card</span>
          <span className={styles.rowNote}>A wash and a glow in its colour on the home screen</span>
        </span>
        <input
          aria-checked={instance.isTintOn}
          aria-label="Colour on the card"
          checked={instance.isTintOn}
          className={styles.switch}
          role="switch"
          type="checkbox"
          onChange={(event) => void setTint({ isTintOn: event.target.checked })}
        />
      </label>
      {instance.isTintOn ? (
        <div className={styles.row}>
          <span className={styles.rowText}><span className={styles.rowTitle}>Strength</span></span>
          <SegmentedControl
            label="Strength"
            options={[{ value: 'faint', label: 'Faint' }, { value: 'medium', label: 'Medium' }, { value: 'strong', label: 'Strong' }]}
            value={instance.tint}
            onValueChange={(value) => {
              const parsed = instanceTint.safeParse(value);

              if (parsed.success) {
                void setTint({ tint: parsed.data });
              }
            }}
          />
        </div>
      ) : null}
      {instance.refresh ? (
        <PanelCardRefresh
          instanceId={instance.id}
          key={instance.refresh.minutes}
          refresh={instance.refresh}
        />
      ) : null}
      <label className={styles.row}>
        <span className={styles.rowText}>
          <span className={styles.rowTitle}>On</span>
          <span className={styles.rowNote}>Off hides its card and stops its bots</span>
        </span>
        <input
          aria-checked={instance.enabled}
          aria-label="On"
          checked={instance.enabled}
          className={styles.switch}
          role="switch"
          type="checkbox"
          onChange={(event) => void turn(event.target.checked)}
        />
      </label>
      {views?.[instance.module]?.peek ? (
        <label className={styles.row}>
          <span className={styles.rowText}>
            <span className={styles.rowTitle}>Mini Board under the card</span>
            <span className={styles.rowNote}>An arrow under its card opens a small view on the home screen</span>
          </span>
          <input
            aria-checked={instance.isPeekOn}
            aria-label="Mini Board under the card"
            checked={instance.isPeekOn}
            className={styles.switch}
            role="switch"
            type="checkbox"
            onChange={(event) => void showPeek(event.target.checked)}
          />
        </label>
      ) : null}
    </div>
  );
}
