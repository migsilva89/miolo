import { Button, DropdownMenu, Input } from '@miolo/ui';
import { useEffect, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import { DialogJudgeRules } from './dialog-judge-rules';
import styles from './dialog.module.css';
import type { JudgeSource, JudgeState } from '@miolo/contracts';

const DIALOG_JUDGE_SOURCES: { id: JudgeSource; label: string; note: string }[] = [
  { id: 'openrouter', label: 'OpenRouter', note: 'Jev, through your OpenRouter account, decides which changes bots on Auto may make without asking. About 3 cents per thousand decisions.' },
  { id: 'typesafe', label: 'TypeSafe', note: 'Jev, with your TypeSafe key, decides which changes bots on Auto may make without asking.' },
  { id: 'opencode', label: 'OpenCode', note: 'Jev, through your OpenCode account (its free Jev), decides which changes bots on Auto may make without asking.' },
  { id: 'cloudflare-workers-ai', label: 'Cloudflare', note: 'Jev, through your Cloudflare account, decides which changes bots on Auto may make without asking.' },
];

const DIALOG_JUDGE_OFF = 'Bots on Auto ask before each change until you choose where Jev comes from.';

const DIALOG_JUDGE_KEY_URL = 'https://typesafe.ai';

interface DialogJudgeProps {
  connected: string;
  onSaved?: (state: JudgeState) => void;
}

export function DialogJudge({ connected, onSaved }: DialogJudgeProps) {
  const [state, setState] = useState<JudgeState | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [key, setKey] = useState('');
  const [failure, setFailure] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const chosen = DIALOG_JUDGE_SOURCES.find(({ id }) => id === state?.source) ?? null;

  useEffect(() => {
    void rpc.providers.judge().then(setState, () => setFailure('Miolo could not read the Auto access setting.'));
  }, [connected]);

  const save = async (source: JudgeSource | null, given?: string) => {
    setFailure(null);
    setIsSaving(true);

    try {
      const result = await rpc.providers.setJudge({ source, key: given });

      setState(result.state);
      onSaved?.(result.state);

      if (result.ok) {
        setIsEditing(false);
        setKey('');
      } else {
        setFailure(result.reason);
      }
    } catch (error) {
      setFailure(error instanceof Error && error.message ? error.message : 'The setting was not saved.');
    } finally {
      setIsSaving(false);
    }
  };

  const choose = (source: JudgeSource | null) => {
    setFailure(null);
    setIsEditing(false);

    if (source === 'typesafe' && !state?.ready.typesafe) {
      setIsEditing(true);
    } else {
      void save(source);
    }
  };

  const needs = (id: JudgeSource) => {
    if (state?.ready[id]) {
      return '';
    }

    return id === 'typesafe' ? ' · needs a key' : ' · sign in first';
  };

  return (
    <>
      <div className={styles.rows}>
        <div className={styles.rowItem}>
          <span className={styles.rowText}>
            Auto access
            <span>{chosen?.note ?? DIALOG_JUDGE_OFF}</span>
          </span>
          {chosen?.id === 'typesafe' && !isEditing ? (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setIsEditing(true)}
            >Change key</Button>
          ) : null}
          <DropdownMenu
            items={[
              { label: 'Off', onSelect: () => choose(null) },
              ...DIALOG_JUDGE_SOURCES.map(({ id, label }) => ({
                label: `${label}${needs(id)}`,
                disabled: id !== 'typesafe' && !state?.ready[id],
                onSelect: () => choose(id),
              })),
            ]}
            label={chosen?.label ?? 'Off'}
          />
        </div>
      </div>
      {isEditing ? (
        <form
          className={styles.session}
          onSubmit={(event) => {
            event.preventDefault();
            void save('typesafe', key);
          }}
        >
          <span className={styles.text}>
            Paste your TypeSafe key. Miolo tries it once, then keeps it in the system&apos;s secret store.
            {' Get one at '}
            <a
              href={DIALOG_JUDGE_KEY_URL}
              rel="noreferrer"
              target="_blank"
            >{new URL(DIALOG_JUDGE_KEY_URL).host}</a>
            .
          </span>
          <span className={styles.inline}>
            <Input
              label="TypeSafe key"
              type="password"
              value={key}
              onChange={(event) => setKey(event.target.value)}
            />
            <Button
              disabled={key.trim().length < 8 || isSaving}
              size="sm"
              type="submit"
            >{isSaving ? 'Trying…' : 'Save'}</Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setIsEditing(false);
                setKey('');
                setFailure(null);
              }}
            >Cancel</Button>
          </span>
        </form>
      ) : null}
      {chosen ? (
        <p className={styles.text}>
          {`Each change a bot on Auto wants to make (the tool, a command or path, the start of an edit) and your latest messages go to ${chosen.label} to be judged.`}
        </p>
      ) : null}
      {chosen && state ? (
        <DialogJudgeRules
          rules={state.rules}
          text="In your own words, tell Jev what bots on Auto may do without asking, or must always ask about. These apply to every bot; each bot can add its own in its panel. Ask first always wins."
          title="Approval rules"
          onSave={(next) => void rpc.providers.setJudgeRules(next).then(setState, () => setFailure('The rules were not saved.'))}
        />
      ) : null}
      {failure ? <p className={styles.error}>{failure}</p> : null}
    </>
  );
}
