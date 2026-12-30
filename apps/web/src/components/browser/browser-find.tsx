import { ChevronDown, ChevronUp, X } from 'lucide-react';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { browserFoundEvent } from '../../types/browser.types';
import styles from './browser-find.module.css';
import { browserFindClose, browserFinds, browserFindWatch } from './browser-find.utils';
import { browserReadyDo } from './browser-ready.utils';
import type * as BrowserTypes from '../../types/browser.types';

interface BrowserFindProps {
  browserId: string;
  tab: BrowserTypes.BrowserTab;
}

export function BrowserFind({ browserId, tab }: BrowserFindProps) {
  const isOpen = useSyncExternalStore(browserFindWatch, () => browserFinds.has(browserId));

  if (!isOpen) {
    return null;
  }

  return (
    <BrowserFindBar
      browserId={browserId}
      key={tab.id}
      tag={tab.tag}
    />
  );
}

interface BrowserFindBarProps {
  browserId: string;
  tag: BrowserTypes.BrowserTag;
}

function BrowserFindBar({ browserId, tag }: BrowserFindBarProps) {
  const [text, setText] = useState('');
  const [matches, setMatches] = useState<{ activeMatchOrdinal: number; matches: number } | null>(null);
  const field = useRef<HTMLInputElement>(null);

  useEffect(() => {
    field.current?.focus();
  }, []);

  useEffect(() => {
    const found = (event: Event) => setMatches(browserFoundEvent.safeParse(event).data?.result ?? null);

    tag.addEventListener('found-in-page', found);

    return () => {
      tag.removeEventListener('found-in-page', found);
      browserReadyDo(tag, () => tag.stopFindInPage('clearSelection'));
    };
  }, [tag]);

  useEffect(() => () => browserFindClose(browserId), [browserId, tag]);

  const find = (forward: boolean) => {
    if (text) {
      browserReadyDo(tag, () => tag.findInPage(text, { forward, findNext: false }));
    }
  };

  const close = () => {
    browserFindClose(browserId);
    tag.focus();
  };

  return (
    <search data-keeps-escape className={styles.bar}>
      <input
        aria-label="Find in page"
        className={styles.field}
        placeholder="Find in page"
        ref={field}
        value={text}
        onChange={(event) => {
          setText(event.target.value);

          if (event.target.value) {
            browserReadyDo(tag, () => tag.findInPage(event.target.value, { forward: true, findNext: true }));
          } else {
            setMatches(null);
            browserReadyDo(tag, () => tag.stopFindInPage('clearSelection'));
          }
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            find(!event.shiftKey);
          } else if (event.key === 'Escape') {
            event.preventDefault();
            close();
          }
        }}
      />
      {text && matches ? <span aria-live="polite" className={styles.count}>{matches.activeMatchOrdinal}/{matches.matches}</span> : null}
      <button
        aria-label="Previous match"
        className={styles.step}
        disabled={!text}
        type="button"
        onClick={() => find(false)}
      ><ChevronUp size={15} /></button>
      <button
        aria-label="Next match"
        className={styles.step}
        disabled={!text}
        type="button"
        onClick={() => find(true)}
      ><ChevronDown size={15} /></button>
      <button
        aria-label="Close find"
        className={styles.step}
        type="button"
        onClick={close}
      ><X size={15} /></button>
    </search>
  );
}
