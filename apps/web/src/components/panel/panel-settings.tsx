import { Button, Input, Skeleton } from '@miolo/ui';
import { useEffect, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import { settingsFailure, settingsJsonSchema, settingsPicks, settingsText } from '../../types/settings.types';
import { PanelAccounts } from './panel-accounts';
import rows from './panel-bot-page.module.css';
import { PanelChoices } from './panel-choices';
import styles from './panel-settings.module.css';
import { PanelSignIn } from './panel-sign-in';
import type { SettingsProperty } from '../../types/settings.types';
import type { SettingsGetResult } from '@miolo/contracts';

interface PanelSettingsProps {
  isRows?: boolean;
  instanceId: string;
  stored: SettingsGetResult;
  onSaved: () => Promise<void>;
}

export function PanelSettings({ isRows = false, instanceId, stored, onSaved }: PanelSettingsProps) {
  const [fields, setFields] = useState<[string, SettingsProperty][] | null>(null);

  const initial: Record<string, string> = Object.fromEntries(Object.entries(stored.values).map(([key, value]) => [key, settingsText.parse(value)]));

  const [draft, setDraft] = useState(initial);

  const initialPicks: Record<string, string[]> = Object.fromEntries(Object.entries(stored.values).map(([key, value]) => [key, settingsPicks.parse(value)]));

  const [picks, setPicks] = useState(initialPicks);

  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    void rpc.settings.schema({ instanceId }).then(({ schema }) => setFields(Object.entries(settingsJsonSchema.parse(schema).properties)));
  }, [instanceId]);

  const save = async () => {
    const plain = (fields ?? []).filter(([, property]) => !property.secret);
    const secrets = (fields ?? []).filter(([key, property]) => property.secret === true && property.signIn !== true && (draft[key] ?? '') !== '');

    try {
      setErrors({});
      await rpc.settings.set({ instanceId, values: Object.fromEntries(plain.map(([key, property]) => [key, property.choices || property.accounts ? picks[key] ?? [] : draft[key] ?? ''])) });

      for (const [key] of secrets) {
        // oxlint-disable-next-line eslint/no-await-in-loop -- secrets are saved one after another so a failure names its field.
        await rpc.secrets.set({
          instanceId,
          key,
          value: draft[key] ?? null,
        });
      }

      await onSaved();
    } catch (error) {
      const failure = settingsFailure.safeParse(error);

      const fieldErrors = failure.success ? Object.entries(failure.data.data.fields).map(([key, field]) => [key, field.message]) : [['_', String(error)]];

      setErrors(Object.fromEntries(fieldErrors));
    }
  };

  const clearSecret = async (key: string) => {
    await rpc.secrets.set({
      instanceId,
      key,
      value: null,
    });
    await onSaved();
  };

  if (isRows) {
    const isChanged = (fields ?? []).some(([key, property]) => (property.choices || property.accounts
      ? (picks[key] ?? []).join('\n') !== (initialPicks[key] ?? []).join('\n')
      : (draft[key] ?? '') !== (initial[key] ?? '')));

    return (
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <div className={rows.panel}>
          {(fields ?? []).filter(([, property]) => property.signIn === true).map(([key, property]) => (
            <div className={rows.block} key={key}>
              <span className={rows.rowTitle}>{property.title ?? key}</span>
              <PanelSignIn
                description={property.description}
                field={key}
                instanceId={instanceId}
                isSet={stored.secrets[key]}
                onSaved={onSaved}
              />
            </div>
          ))}
          {(fields ?? []).filter(([, property]) => property.accounts).map(([key, property]) => (
            <div className={rows.block} key={key}>
              <PanelAccounts
                chosen={picks[key] ?? []}
                connectorId={property.accounts?.connector ?? ''}
                description={errors[key] ?? property.description}
                scopes={property.accounts?.scopes ?? []}
                title={property.title ?? key}
                onChange={(chosen) => setPicks({ ...picks, [key]: chosen })}
              />
            </div>
          ))}
          {(fields ?? []).filter(([, property]) => property.choices === true).map(([key, property]) => (
            <div className={rows.block} key={key}>
              <PanelChoices
                description={errors[key] ?? property.description}
                field={key}
                instanceId={instanceId}
                title={property.title ?? key}
                unticked={picks[key] ?? []}
                onChange={(unticked) => setPicks({ ...picks, [key]: unticked })}
              />
            </div>
          ))}
          {(fields ?? []).filter(([, property]) => property.signIn !== true && property.choices !== true && !property.accounts).map(([key, property]) => (
            <label className={rows.row} key={key}>
              <span className={rows.rowText}>
                <span className={rows.rowTitle}>{property.title ?? key}</span>
                <span className={rows.rowNote}>
                  {errors[key] ?? (property.secret ? `${stored.secrets[key] ? 'Set' : 'Not set'} · kept in the system store` : property.description)}
                </span>
              </span>
              {property.secret && stored.secrets[key] ? (
                <button
                  className={rows.small}
                  type="button"
                  onClick={(event) => {
                    event.preventDefault();
                    void clearSecret(key);
                  }}
                >Clear</button>
              ) : null}
              <input
                aria-label={property.title ?? key}
                className={rows.input}
                inputMode={property.type === 'number' || property.type === 'integer' ? 'numeric' : undefined}
                placeholder={property.secret ? '••••••' : undefined}
                type={property.secret ? 'password' : 'text'}
                value={draft[key] ?? ''}
                onChange={(event) => setDraft({ ...draft, [key]: event.target.value })}
              />
            </label>
          ))}
        </div>
        {errors._ ? <p className={rows.hint}>{errors._}</p> : null}
        {isChanged ? (
          <span className={rows.formActions}>
            <Button
              size="sm"
              type="button"
              variant="ghost"
              onClick={() => {
                setDraft(initial);
                setPicks(initialPicks);
              }}
            >Discard</Button>
            <Button size="sm" type="submit">Save</Button>
          </span>
        ) : null}
      </form>
    );
  }

  return (
    <Skeleton
      label="Loading settings"
      lines={4}
      loading={fields === null}
    >
      <form
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        {(fields ?? []).filter(([, property]) => property.signIn === true).map(([key, property]) => (
          <div className={styles.field} key={key}>
            <span className={styles.label}>{property.title ?? key}</span>
            <PanelSignIn
              description={property.description}
              field={key}
              instanceId={instanceId}
              isSet={stored.secrets[key]}
              onSaved={onSaved}
            />
          </div>
        ))}
        {(fields ?? []).filter(([, property]) => property.accounts).map(([key, property]) => (
          <div className={styles.field} key={key}>
            <PanelAccounts
              chosen={picks[key] ?? []}
              connectorId={property.accounts?.connector ?? ''}
              description={errors[key] ?? property.description}
              scopes={property.accounts?.scopes ?? []}
              title={property.title ?? key}
              onChange={(chosen) => setPicks({ ...picks, [key]: chosen })}
            />
          </div>
        ))}
        {(fields ?? []).filter(([, property]) => property.choices === true).map(([key, property]) => (
          <div className={styles.field} key={key}>
            <PanelChoices
              description={errors[key] ?? property.description}
              field={key}
              instanceId={instanceId}
              title={property.title ?? key}
              unticked={picks[key] ?? []}
              onChange={(unticked) => setPicks({ ...picks, [key]: unticked })}
            />
          </div>
        ))}
        {(fields ?? []).filter(([, property]) => property.signIn !== true && property.choices !== true && !property.accounts).map(([key, property]) => (property.type === 'number' || property.type === 'integer' ? (
          <div className={styles.inline} key={key}>
            <span className={styles.text}>
              <span className={styles.label}>{property.title ?? key}</span>
              {property.description ? <span className={styles.note}>{property.description}</span> : null}
            </span>
            <Input
              error={errors[key]}
              inputMode="numeric"
              label={property.title ?? key}
              value={draft[key] ?? ''}
              onChange={(event) => setDraft({ ...draft, [key]: event.target.value })}
            />
          </div>
        ) : (
          <div className={styles.field} key={key}>
            <Input
              description={property.secret ? `${stored.secrets[key] ? 'Set' : 'Not set'} · kept in the system store` : property.description}
              error={errors[key]}
              label={property.title ?? key}
              placeholder={property.secret ? '••••••' : undefined}
              type={property.secret ? 'password' : 'text'}
              value={draft[key] ?? ''}
              onChange={(event) => setDraft({ ...draft, [key]: event.target.value })}
            />
            {property.secret && stored.secrets[key] ? (
              <Button
                size="sm"
                type="button"
                variant="ghost"
                onClick={() => void clearSecret(key)}
              >
              Clear
              </Button>
            ) : null}
          </div>
        )))}
        {errors._ ? <p className={styles.error}>{errors._}</p> : null}
        {(fields ?? []).some(([, property]) => property.signIn !== true) ? (
          <span className={styles.submit}>
            <Button size="sm" type="submit">Save</Button>
          </span>
        ) : null}
      </form>
    </Skeleton>
  );
}
