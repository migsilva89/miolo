import { BOT_MODULE_SCOPES, BOT_NO_SPACE, BOT_PERMISSIONS, BOT_SKILL_LEARNING } from '@miolo/contracts';
import { Trash2 } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import { chatToolTitle } from '../chat/chat.utils';
import { DialogJudgeRules } from '../dialog/dialog-judge-rules';
import { PanelBotComputer } from './panel-bot-computer';
import styles from './panel-bot-page.module.css';
import { panelBotUsageLearning } from './panel-bot-usage.utils';
import { PANEL_MODULE_SCOPES, PANEL_PERMISSIONS, PANEL_SKILL_LEARNING } from './panel.constants';
import type * as ContractsTypes from '@miolo/contracts';

interface PanelBotPermissionsProps {
  instanceId: string;
  target: ContractsTypes.BotTarget | null;
  draft: ContractsTypes.BotSettings;
  learning: ContractsTypes.MemoryLearning | null;
  onChange: (change: Partial<ContractsTypes.BotSettings>) => void;
}

export function PanelBotPermissions({ instanceId, target, draft, learning, onChange }: PanelBotPermissionsProps) {
  const permissionId = useId();
  const skillsId = useId();
  const modulesId = useId();
  const [canBuild, setCanBuild] = useState(false);
  const [hasJudge, setHasJudge] = useState(true);

  useEffect(() => {
    void rpc.system.info().then((info) => setCanBuild(info.customModules.running), () => undefined);
    void rpc.providers.judge().then((state) => setHasJudge(state.source !== null && state.ready[state.source]), () => undefined);
  }, []);

  const learnsNote = 'Every 20 answers, or after 15 minutes quiet, a cheaper model rereads the chat and keeps what lasts';
  const learnsSpent = learning ? panelBotUsageLearning(learning) : 'Nothing spent on it yet';

  const switches = [
    { key: 'browser', label: 'Browser', note: 'Uses its space\'s Web pane when asked or when nothing else can answer. Off saves tokens on every message', isShown: true },
    { key: 'artifacts', label: 'Artifacts', note: 'Makes pages, charts and diagrams that stay in the space. Off saves tokens on every message', isShown: true },
    { key: 'memory', label: 'Memory', note: 'Keeps lasting facts about you and uses them in every chat. Off hides its memories and its memory tools', isShown: true },
    { key: 'learns', label: 'Learn on its own', note: target ? `${learnsNote}. ${learnsSpent}` : learnsNote, isShown: draft.memory },
    { key: 'addsNotes', label: 'Add to my notes', note: 'Adds a new note to Notes when you ask it to note something down. It can always read your notes, and never changes or deletes them', isShown: true },
    { key: 'planFirst', label: 'Plan first on big jobs', note: 'Before a long job it lists its steps as todos and waits for your Start', isShown: true },
    { key: 'alwaysNotify', label: 'Tell me even while Miolo is open', note: 'A sound and a notice when it needs you or finishes, even with Miolo in front', isShown: true },
    { key: 'managesSpaces', label: 'Can manage spaces', note: 'Adds, renames and turns spaces on or off, asking you first', isShown: true },
    { key: 'computer', label: 'Control the computer', note: 'Uses your mouse, keyboard and apps. Every action that changes something asks you first', isShown: true },
    { key: 'outsideAgents', label: 'Talk with outside agents', note: 'Coding agents on this computer, such as Claude Code or Codex, can message it through Miolo. Each gets its own conversation here, and only you approve what it does', isShown: true },
    { key: 'chrome', label: 'Use my Chrome', note: 'Only when you ask for it: drives your own Chrome with agent-browser. Every action that changes a page asks you first', isShown: true },
  ] as const;

  const hasSpace = instanceId !== BOT_NO_SPACE || draft.spaces.length > 0;
  const moduleScopes = BOT_MODULE_SCOPES.filter((scope) => scope !== 'own' || hasSpace || draft.buildsModules === 'own');

  return (
    <>
      <section>
        <div className={styles.panel}>
          <div className={styles.row}>
            <span className={styles.rowText}>
              <span className={styles.rowTitle} id={permissionId}>Access</span>
              <span className={styles.rowNote}>{PANEL_PERMISSIONS[draft.permission].note}</span>
              {draft.permission === 'auto' && !hasJudge ? <span className={styles.rowNote}>Jev is not set up yet: choose where it comes from in Settings, AI, Auto access.</span> : null}
            </span>
            <select
              aria-labelledby={permissionId}
              className={`${styles.select} ${styles.compact}`}
              value={draft.permission}
              onChange={(event) => onChange({ permission: BOT_PERMISSIONS.find((level) => level === event.target.value) ?? 'ask' })}
            >
              {BOT_PERMISSIONS.map((level) => <option key={level} value={level}>{PANEL_PERMISSIONS[level].title}</option>)}
            </select>
          </div>
          {draft.permission === 'auto' ? (
            <div className={styles.row}>
              <DialogJudgeRules
                rules={draft.judgeRules}
                text="Rules for this bot only, on top of the ones in Settings, AI, which apply to every bot. Jev reads them, so it must be on. Ask first wins, even over Always."
                title="This bot's approval rules"
                onSave={(next) => onChange({ judgeRules: next })}
              />
            </div>
          ) : null}
        </div>
      </section>
      <section>
        <div className={styles.panel}>
          {switches.filter(({ isShown }) => isShown).map(({ key, label, note }) => (
            <label className={styles.row} key={key}>
              <span className={styles.rowText}>
                <span className={styles.rowTitle}>{label}</span>
                <span className={styles.rowNote}>{note}</span>
              </span>
              <input
                aria-checked={draft[key]}
                aria-label={label}
                checked={draft[key]}
                className={styles.switch}
                role="switch"
                type="checkbox"
                onChange={(event) => onChange({ [key]: event.target.checked })}
              />
            </label>
          ))}
          {canBuild ? (
            <div className={styles.row}>
              <span className={styles.rowText}>
                <span className={styles.rowTitle} id={modulesId}>Modules it can change</span>
                <span className={styles.rowNote}>{PANEL_MODULE_SCOPES[draft.buildsModules].note}</span>
              </span>
              <select
                aria-labelledby={modulesId}
                className={`${styles.select} ${styles.compact}`}
                value={draft.buildsModules}
                onChange={(event) => onChange({ buildsModules: BOT_MODULE_SCOPES.find((scope) => scope === event.target.value) ?? 'off' })}
              >
                {moduleScopes.map((scope) => <option key={scope} value={scope}>{PANEL_MODULE_SCOPES[scope].title}</option>)}
              </select>
            </div>
          ) : null}
          {draft.memory && draft.learns ? (
            <div className={styles.row}>
              <span className={styles.rowText}>
                <span className={styles.rowTitle} id={skillsId}>Skills it learns</span>
                <span className={styles.rowNote}>{PANEL_SKILL_LEARNING[draft.skillLearning].note}</span>
              </span>
              <select
                aria-labelledby={skillsId}
                className={`${styles.select} ${styles.compact}`}
                value={draft.skillLearning}
                onChange={(event) => onChange({ skillLearning: BOT_SKILL_LEARNING.find((mode) => mode === event.target.value) ?? 'ask' })}
              >
                {BOT_SKILL_LEARNING.map((mode) => <option key={mode} value={mode}>{PANEL_SKILL_LEARNING[mode].title}</option>)}
              </select>
            </div>
          ) : null}
          {draft.computer && target ? <PanelBotComputer target={target} /> : null}
        </div>
      </section>
      <section>
        <h3 className={styles.groupTitle}>Always allowed</h3>
        <div className={styles.panel}>
          {draft.alwaysAllow.length === 0 ? <p className={styles.empty}>Nothing yet. When you press Always on a request, it shows here.</p> : null}
          {draft.alwaysAllow.map((tool) => (
            <div className={styles.row} key={tool}>
              <span className={styles.rowText}>
                <span className={styles.rowTitle}>{chatToolTitle(tool)}</span>
                <span className={styles.rowNote}>Runs without asking you</span>
              </span>
              <button
                aria-label={`Ask again before ${chatToolTitle(tool)}`}
                className={styles.bin}
                title="Ask again"
                type="button"
                onClick={() => onChange({ alwaysAllow: draft.alwaysAllow.filter((name) => name !== tool) })}
              ><Trash2 size={14} /></button>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
