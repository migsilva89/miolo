import { BOT_IMAGE_SOURCES, BOT_THINKING, botCompactShare } from '@miolo/contracts';
import { SegmentedControl } from '@miolo/ui';
import { useEffect, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import styles from './panel-bot-page.module.css';
import { PANEL_COMPACT_SHARES, PANEL_THINKING_LABELS } from './panel.constants';
import type * as ContractsTypes from '@miolo/contracts';

interface PanelBotModelProps {
  draft: ContractsTypes.BotSettings;
  models: ContractsTypes.ProviderModel[];
  part: 'model' | 'backup';
  onChange: (change: Partial<ContractsTypes.BotSettings>) => void;
}

export function PanelBotModel({ draft, models, part, onChange }: PanelBotModelProps) {
  const [defaultModel, setDefaultModel] = useState<ContractsTypes.BotModel | null>(null);
  const [providers, setProviders] = useState<ContractsTypes.ProviderSummary[]>([]);

  useEffect(() => {
    void rpc.providers.list().then((list) => {
      setDefaultModel(list.defaultModel);
      setProviders(list.providers);
    });
  }, []);

  const panelModelKey = (model: ContractsTypes.BotModel | null) => (model ? JSON.stringify([model.provider, model.id]) : '');
  const known = new Set(models.map(panelModelKey));

  const extra = new Map([draft.model, draft.fallback]
    .filter((model): model is ContractsTypes.BotModel => model !== null && !known.has(panelModelKey(model)))
    .map((model) => [panelModelKey(model), model]));

  const choices = [...models, ...[...extra.values()].map((model) => ({ ...model, name: `${model.id} (not connected)` }))];
  const modelOf = (key: string) => choices.find((model) => panelModelKey(model) === key) ?? null;
  const defaultName = models.find((model) => panelModelKey(model) === panelModelKey(defaultModel))?.name ?? 'none chosen yet';

  const modelOptions = choices.map((model) => (
    <option key={panelModelKey(model)} value={panelModelKey(model)}>
      {model.name} · {model.provider}
    </option>
  ));

  const modelRow = (
    <label className={styles.row}>
      <span className={styles.rowText}>
        <span className={styles.rowTitle}>Model</span>
        <span className={styles.rowNote}>Default follows Settings, under AI</span>
      </span>
      <select
        className={styles.select}
        value={panelModelKey(draft.model)}
        onChange={(event) => onChange({ model: modelOf(event.target.value) })}
      >
        <option value="">Default ({defaultName})</option>
        {modelOptions}
      </select>
    </label>
  );

  const thinkingRow = (
    <div className={styles.row}>
      <span className={styles.rowText}>
        <span className={styles.rowTitle}>Thinking</span>
        <span className={styles.rowNote}>More thinking, slower answers</span>
      </span>
      <SegmentedControl
        className={styles.segmented}
        label="Thinking"
        options={[{ value: '', label: 'Default' }, ...BOT_THINKING.map((level) => ({ value: level, label: PANEL_THINKING_LABELS[level] }))]}
        value={draft.thinking ?? ''}
        onValueChange={(value) => onChange({ thinking: BOT_THINKING.find((level) => level === value) ?? null })}
      />
    </div>
  );

  const windows = [draft.model ?? defaultModel, draft.fallback]
    .flatMap((model) => (model ? [models.find((listed) => panelModelKey(listed) === panelModelKey(model))?.contextWindow ?? 0] : []))
    .filter((size) => size > 0);

  const contextWindow = windows.length > 0 ? Math.min(...windows) : null;
  const tokensAt = (share: number) => (contextWindow ? ` · ${Math.round((contextWindow * share) / 1000)}K` : '');

  const compactRow = (
    <label className={styles.row}>
      <span className={styles.rowText}>
        <span className={styles.rowTitle}>Summarise the chat at</span>
        <span className={styles.rowNote}>Older messages are summarised; the bot can still search them</span>
      </span>
      <select
        className={styles.select}
        value={draft.compactAt === null ? '' : String(draft.compactAt)}
        onChange={(event) => onChange({ compactAt: event.target.value ? Number(event.target.value) : null })}
      >
        <option value="">{contextWindow ? `Default (${Math.round(botCompactShare(contextWindow, null) * 100)}%${tokensAt(botCompactShare(contextWindow, null))})` : 'Default (half its context, 75% on small models)'}</option>
        {PANEL_COMPACT_SHARES.map((share) => (
          <option key={share} value={String(share)}>{Math.round(share * 100)}%{tokensAt(share)}</option>
        ))}
      </select>
    </label>
  );

  const pictureSources = providers.filter((provider) => provider.pictures || provider.id === draft.images);

  const imagesRow = (
    <label className={styles.row}>
      <span className={styles.rowText}>
        <span className={styles.rowTitle}>Images with</span>
        <span className={styles.rowNote}>The account that makes its pictures</span>
      </span>
      <select
        className={styles.select}
        value={draft.images}
        onChange={(event) => onChange({ images: BOT_IMAGE_SOURCES.find((source) => source === event.target.value) ?? 'auto' })}
      >
        <option value="auto">Automatic</option>
        {pictureSources.map((provider) => (
          <option key={provider.id} value={provider.id}>
            {provider.name}{provider.pictures ? '' : ' (not connected)'}
          </option>
        ))}
      </select>
    </label>
  );

  const backupRow = (
    <label className={styles.row}>
      <span className={styles.rowText}>
        <span className={styles.rowTitle}>If it fails, try</span>
        <span className={styles.rowNote}>Used when the model does not answer</span>
      </span>
      <select
        className={styles.select}
        value={panelModelKey(draft.fallback)}
        onChange={(event) => onChange({ fallback: modelOf(event.target.value) })}
      >
        <option value="">Nothing else</option>
        {modelOptions}
      </select>
    </label>
  );

  return (
    <div className={styles.panel}>
      {part === 'model' ? <>{modelRow}{thinkingRow}{compactRow}{imagesRow}</> : backupRow}
    </div>
  );
}
