import { BOT_SKILLS_ALWAYS } from '@miolo/contracts';
import { Button, SegmentedControl } from '@miolo/ui';
import { Pencil, Trash2 } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import styles from './panel-bot-page.module.css';
import { PANEL_SKILL_SOURCES } from './panel.constants';
import type { PanelBotSkillDraft, PanelBotSkillFilter } from '../../types/panel.types';
import type { BotSettings, BotSkillEntry } from '@miolo/contracts';

const PANEL_BOT_SKILLS_FILTERS = [{ value: 'all', label: 'All' }, { value: 'local', label: 'Local' }, { value: 'active', label: 'Active' }];

interface PanelBotSkillsProps {
  instanceId: string;
  botId: string;
  draft: BotSettings;
  onChange: (change: Partial<BotSettings>) => void;
}

export function PanelBotSkills({ instanceId, botId, draft, onChange }: PanelBotSkillsProps) {
  const [catalog, setCatalog] = useState<BotSkillEntry[] | null>(null);
  const [version, setVersion] = useState(0);
  const [filter, setFilter] = useState<PanelBotSkillFilter>('all');
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<PanelBotSkillDraft | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const nameId = useId();
  const whenId = useId();
  const textId = useId();

  useEffect(() => {
    void rpc.bots.skillCatalog({ instanceId, botId }).then(setCatalog, () => setCatalog([]));
  }, [instanceId, botId, version]);

  const computer = catalog?.filter((skill) => skill.source === 'computer').map((skill) => skill.name) ?? [];
  const sharedOn = new Set(draft.inherit.includes('skills') ? draft.sharedSkills ?? computer : []);
  const isOwn = (skill: BotSkillEntry) => skill.source === 'bot' || skill.source === 'learned';
  const isAlways = (name: string) => BOT_SKILLS_ALWAYS.includes(name);
  const isSwitchable = (skill: BotSkillEntry) => isOwn(skill) || (skill.source === 'miolo' && (isAlways(skill.name) || draft.artifacts || draft.managesSpaces || draft.buildsModules !== 'off'));
  const isMioloOn = (name: string) => (draft.managesSpaces || isAlways(name) ? !draft.offSkills.includes(name) : draft.onSkills.includes(name));

  const isOn = (skill: BotSkillEntry) => {
    if (skill.source === 'computer') {
      return sharedOn.has(skill.name);
    }

    if (skill.source === 'miolo') {
      return isSwitchable(skill) && isMioloOn(skill.name);
    }

    return isSwitchable(skill) ? !draft.offSkills.includes(skill.name) : skill.isActive;
  };

  const words = query.trim().toLowerCase();

  const shown = (catalog ?? []).filter((skill) => (filter === 'all' || (filter === 'local' ? skill.source === 'computer' : isOn(skill)))
    && (words === '' || `${skill.name} ${skill.description}`.toLowerCase().includes(words)));

  const toggle = (name: string, isTurningOn: boolean) => {
    const next = new Set(sharedOn);

    if (isTurningOn) {
      next.add(name);
    } else {
      next.delete(name);
    }

    const inherit = next.size > 0 ? [...new Set([...draft.inherit, 'skills' as const])] : draft.inherit.filter((item) => item !== 'skills');

    onChange({ inherit, sharedSkills: [...next] });
  };

  const toggleOwn = (name: string, isTurningOn: boolean) => {
    onChange({ offSkills: isTurningOn ? draft.offSkills.filter((off) => off !== name) : [...draft.offSkills, name] });
  };

  const toggleMiolo = (name: string, isTurningOn: boolean) => {
    if (draft.managesSpaces || isAlways(name)) {
      toggleOwn(name, isTurningOn);

      return;
    }

    onChange({ onSkills: isTurningOn ? [...draft.onSkills, name] : draft.onSkills.filter((on) => on !== name) });
  };

  const save = async () => {
    if (!editing) {
      return;
    }

    setIsBusy(true);
    setFailure(null);

    try {
      const saved = await rpc.bots.skillSave({
        instanceId,
        botId,
        ...editing,
      });

      if (saved.kind === 'refused') {
        setFailure(saved.reason);

        return;
      }

      const isAllShared = draft.sharedSkills === null && draft.inherit.includes('skills');

      if (editing.path === null && !isAllShared) {
        toggle(saved.name, true);
      }

      setEditing(null);
      setVersion((current) => current + 1);
    } catch {
      setFailure('The skill could not be saved.');
    } finally {
      setIsBusy(false);
    }
  };

  const remove = async (skill: BotSkillEntry) => {
    setConfirming(null);
    await rpc.bots.skillDelete({
      instanceId,
      botId,
      path: skill.path,
    }).catch(() => setFailure('The skill could not be deleted.'));

    if (skill.source === 'computer' && sharedOn.has(skill.name)) {
      toggle(skill.name, false);
    }

    if (isOwn(skill) && draft.offSkills.includes(skill.name)) {
      toggleOwn(skill.name, true);
    }

    setVersion((current) => current + 1);
  };

  const emptyText = [
    { when: catalog === null, text: 'Loading…' },
    { when: catalog?.length === 0, text: 'No skills yet. Create one with New skill.' },
  ].find((choice) => choice.when)?.text ?? 'Nothing matches.';

  if (editing) {
    return (
      <section>
        <div className={styles.panel}>
          <div className={`${styles.block} ${styles.field}`}>
            <label className={styles.rowTitle} htmlFor={nameId}>Name</label>
            <input
              className={`${styles.input} ${styles.search}`}
              disabled={editing.path !== null}
              id={nameId}
              maxLength={64}
              placeholder="Weekly sales report"
              value={editing.name}
              onChange={(event) => setEditing({ ...editing, name: event.target.value })}
            />
          </div>
          <div className={`${styles.block} ${styles.field}`}>
            <label className={styles.rowTitle} htmlFor={whenId}>When to use it</label>
            <textarea
              className={`${styles.textarea} ${styles.short}`}
              id={whenId}
              maxLength={1_024}
              placeholder="A sentence or two: its job, and the moment a bot should reach for it."
              rows={3}
              value={editing.description}
              onChange={(event) => setEditing({ ...editing, description: event.target.value })}
            />
          </div>
          <div className={`${styles.block} ${styles.field}`}>
            <label className={styles.rowTitle} htmlFor={textId}>Instructions</label>
            <textarea
              className={styles.textarea}
              id={textId}
              maxLength={12_000}
              placeholder="The steps in order, the tools to use, and how the result should look. Markdown works."
              rows={12}
              value={editing.instructions}
              onChange={(event) => setEditing({ ...editing, instructions: event.target.value })}
            />
          </div>
        </div>
        {failure ? <p className={styles.hint} role="alert">{failure}</p> : null}
        <div className={styles.formActions}>
          <Button
            size="sm"
            type="button"
            variant="ghost"
            onClick={() => {
              setEditing(null);
              setFailure(null);
            }}
          >Cancel</Button>
          <Button
            disabled={isBusy || !editing.name.trim() || !editing.description.trim() || !editing.instructions.trim()}
            size="sm"
            type="button"
            onClick={() => void save()}
          >{editing.path === null ? 'Create skill' : 'Save'}</Button>
        </div>
      </section>
    );
  }

  return (
    <>
      <p className={styles.hint}>
        Skills are instructions a bot loads when a task needs them. Local skills live on this computer and any bot can turn them on.
      </p>
      <input
        aria-label="Search skills"
        className={`${styles.input} ${styles.wide}`}
        placeholder="Search skills"
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <div className={styles.finder}>
        <SegmentedControl
          className={styles.segmented}
          label="Show"
          options={PANEL_BOT_SKILLS_FILTERS}
          value={filter}
          onValueChange={(value) => setFilter(value === 'local' || value === 'active' ? value : 'all')}
        />
        <button
          className={`${styles.small} ${styles.push}`}
          type="button"
          onClick={() => setEditing({
            path: null,
            name: '',
            description: '',
            instructions: '',
          })}
        >New skill</button>
      </div>
      <div className={styles.panel}>
        {shown.map((skill) => (
          <div className={styles.row} key={skill.path}>
            <span className={styles.rowText}>
              <span className={styles.rowTitle}>{skill.name}</span>
              <span className={`${styles.rowNote} ${styles.clamp}`} title={skill.description}>{`${skill.source === 'computer' && skill.isEditable ? 'Made in Miolo, shared with other apps' : PANEL_SKILL_SOURCES[skill.source]} · ${skill.description}`}</span>
            </span>
            {skill.isEditable && confirming === skill.path ? (
              <button
                className={`${styles.small} ${styles.danger}`}
                type="button"
                onClick={() => void remove(skill)}
              >Delete</button>
            ) : null}
            {skill.isEditable && confirming !== skill.path ? (
              <>
                <button
                  aria-label={`Edit ${skill.name}`}
                  className={styles.bin}
                  title="Edit"
                  type="button"
                  onClick={() => setEditing({
                    path: skill.path,
                    name: skill.name,
                    description: skill.description,
                    instructions: skill.instructions ?? '',
                  })}
                ><Pencil size={14} /></button>
                <button
                  aria-label={`Delete ${skill.name}`}
                  className={styles.bin}
                  title="Delete"
                  type="button"
                  onClick={() => setConfirming(skill.path)}
                ><Trash2 size={14} /></button>
              </>
            ) : null}
            {skill.source === 'computer' || isSwitchable(skill) ? (
              <input
                aria-checked={isOn(skill)}
                aria-label={`Use ${skill.name}`}
                checked={isOn(skill)}
                className={styles.switch}
                role="switch"
                type="checkbox"
                onChange={(event) => {
                  if (skill.source === 'miolo') {
                    toggleMiolo(skill.name, event.target.checked);

                    return;
                  }

                  (isSwitchable(skill) ? toggleOwn : toggle)(skill.name, event.target.checked);
                }}
              />
            ) : null}
          </div>
        ))}
        {shown.length === 0 ? <p className={styles.empty}>{emptyText}</p> : null}
      </div>
      {failure ? <p className={styles.hint} role="alert">{failure}</p> : null}
    </>
  );
}
