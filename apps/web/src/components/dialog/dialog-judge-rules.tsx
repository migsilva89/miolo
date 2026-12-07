import { judgeRule } from '@miolo/contracts';
import { Button, DropdownMenu, Input } from '@miolo/ui';
import { Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import styles from './dialog-judge-rules.module.css';
import dialogStyles from './dialog.module.css';
import type { JudgeRule, JudgeState } from '@miolo/contracts';

const DIALOG_JUDGE_BEHAVIOR = {
  allow: 'Allow automatically',
  ask: 'Ask first',
} satisfies Record<JudgeRule['behavior'], string>;

interface DialogJudgeRulesProps {
  rules: JudgeRule[];
  onSaved: (state: JudgeState) => void;
  onFailure: (reason: string) => void;
}

export function DialogJudgeRules({ rules, onSaved, onFailure }: DialogJudgeRulesProps) {
  const [draft, setDraft] = useState<JudgeRule>({ when: '', behavior: 'allow' });
  const [editing, setEditing] = useState<number | null>(null);
  const isRepeated = rules.some((rule, index) => index !== editing && rule.when.toLowerCase() === draft.when.trim().toLowerCase());
  const isValid = judgeRule.safeParse(draft).success && !isRepeated;

  const save = (next: JudgeRule[]) => {
    void rpc.providers.setJudgeRules(next).then(onSaved, () => onFailure('The rules were not saved.'));
  };

  const submit = () => {
    const rule = judgeRule.parse(draft);

    save(editing === null ? [...rules, rule] : rules.map((current, index) => (index === editing ? rule : current)));
    setDraft({ when: '', behavior: draft.behavior });
    setEditing(null);
  };

  return (
    <section className={styles.rules}>
      <h3 className={styles.title}>Approval rules</h3>
      <p className={dialogStyles.text}>
        In your own words, tell Jev what bots on Auto may do without asking, or must always ask about. Ask first always wins.
      </p>
      <form
        className={dialogStyles.inline}
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <Input
          label="When a bot wants to"
          maxLength={300}
          placeholder="e.g. send emails for me"
          value={draft.when}
          onChange={(event) => setDraft({ ...draft, when: event.target.value })}
        />
        <DropdownMenu
          items={Object.entries(DIALOG_JUDGE_BEHAVIOR).map(([behavior, label]) => ({
            label,
            onSelect: () => setDraft({ ...draft, behavior: judgeRule.shape.behavior.parse(behavior) }),
          }))}
          label={DIALOG_JUDGE_BEHAVIOR[draft.behavior]}
        />
        <Button
          disabled={!isValid}
          size="sm"
          type="submit"
        >{editing === null ? 'Add rule' : 'Save rule'}</Button>
      </form>
      {rules.length > 0 ? (
        <div className={dialogStyles.rows}>
          {rules.map((rule, index) => (
            <div className={dialogStyles.rowItem} key={`${rule.behavior}-${rule.when}`}>
              <span className={styles.when} title={rule.when}>{rule.when}</span>
              <span className={styles.behavior}>{DIALOG_JUDGE_BEHAVIOR[rule.behavior]}</span>
              <button
                aria-label={`Edit rule: ${rule.when}`}
                className={styles.icon}
                type="button"
                onClick={() => {
                  setDraft(rule);
                  setEditing(index);
                }}
              ><Pencil size={13} /></button>
              <button
                data-danger
                aria-label={`Delete rule: ${rule.when}`}
                className={styles.icon}
                type="button"
                onClick={() => {
                  save(rules.filter((_, position) => position !== index));
                  setEditing(null);
                }}
              ><Trash2 size={13} /></button>
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}
