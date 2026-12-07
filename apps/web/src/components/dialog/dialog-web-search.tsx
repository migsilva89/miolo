import { Button, DropdownMenu, Input } from '@miolo/ui';
import { useEffect, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import styles from './dialog.module.css';
import type { WebSearchSource, WebSearchState } from '@miolo/contracts';

const DIALOG_WEB_SEARCH_SOURCES: { id: WebSearchSource; label: string; note: string; keyUrl?: string }[] = [
  { id: 'model', label: 'Model\'s own', note: 'Bots on Claude or ChatGPT search with their own model, with no key.' },
  { id: 'brave', label: 'Brave', note: 'Every bot searches with Brave, using your key.', keyUrl: 'https://api-dashboard.search.brave.com' },
  { id: 'tavily', label: 'Tavily', note: 'Every bot searches with Tavily, using your key.', keyUrl: 'https://app.tavily.com' },
];

export function DialogWebSearch() {
  const [state, setState] = useState<WebSearchState | null>(null);
  const [editing, setEditing] = useState<WebSearchSource | null>(null);
  const [key, setKey] = useState('');
  const [failure, setFailure] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const source = DIALOG_WEB_SEARCH_SOURCES.find(({ id }) => id === (editing ?? state?.source)) ?? DIALOG_WEB_SEARCH_SOURCES[0];

  useEffect(() => {
    void rpc.providers.webSearch().then(setState, () => setFailure('Miolo could not read the web search setting.'));
  }, []);

  const save = async (next: WebSearchSource, given?: string) => {
    setFailure(null);
    setIsSaving(true);

    try {
      const result = await rpc.providers.setWebSearch({ source: next, key: given });

      setState(result.state);

      if (result.ok) {
        setEditing(null);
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

  const choose = (next: WebSearchSource) => {
    setFailure(null);

    if (next === 'model' || state?.keys[next]) {
      setEditing(null);
      void save(next);
    } else {
      setEditing(next);
    }
  };

  return (
    <>
      <div className={styles.rows}>
        <div className={styles.rowItem}>
          <span className={styles.rowText}>
            Web search
            <span>{source.note}</span>
          </span>
          {source.id !== 'model' && editing === null ? (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setEditing(source.id)}
            >Change key</Button>
          ) : null}
          <DropdownMenu
            items={DIALOG_WEB_SEARCH_SOURCES.map(({ id, label }) => ({ label, onSelect: () => choose(id) }))}
            label={source.label}
          />
        </div>
      </div>
      {editing && editing !== 'model' ? (
        <form
          className={styles.session}
          onSubmit={(event) => {
            event.preventDefault();
            void save(editing, key);
          }}
        >
          <span className={styles.text}>
            Paste your {source.label} key. Miolo tries it once, then keeps it in the system's secret store for every bot.
            {source.keyUrl ? (
              <>
                {' Get one at '}
                <a
                  href={source.keyUrl}
                  rel="noreferrer"
                  target="_blank"
                >{new URL(source.keyUrl).host}</a>
                .
              </>
            ) : null}
          </span>
          <span className={styles.inline}>
            <Input
              label={`${source.label} key`}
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
                setEditing(null);
                setKey('');
                setFailure(null);
              }}
            >Cancel</Button>
          </span>
        </form>
      ) : null}
      {failure ? <p className={styles.error}>{failure}</p> : null}
    </>
  );
}
