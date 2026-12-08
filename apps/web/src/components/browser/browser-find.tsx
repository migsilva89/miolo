import { ChevronDown, ChevronUp, X } from 'lucide-react';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import styles from './browser-find.module.css';
import { browserFindClose, browserFinds, browserFindWatch } from './browser-find.utils';
import type * as BrowserTypes from '../../types/browser.types';

interface BrowserFindProps {
  browserId: string;
  tab: BrowserTypes.BrowserTab;
}

export function BrowserFind({ browserId, tab }: BrowserFindProps) {
  const isOpen = useSyncExternalStore(browserFindWatch, () => browserFinds.has(browserId));

  if (!isOpen) {
    return <div className={styles.spot} />;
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
  const field = useRef<HTMLInputElement>(null);

  useEffect(() => {
    field.current?.focus();
  }, []);

  useEffect(() => () => tag.stopFindInPage(), [tag]);

  useEffect(() => () => browserFindClose(browserId), [browserId, tag]);

  const find = (forward: boolean) => {
    if (text) {
      tag.findInPage(text, { forward });
    }
  };

  const close = () => {
    tag.stopFindInPage();
    browserFindClose(browserId);
  };

  return (
    <div className={styles.spot}>
      <div className={styles.bar} data-browser-mask="">
        <input
          aria-label="Find in page"
          className={styles.field}
          placeholder="Find in page"
          ref={field}
          value={text}
          onChange={(event) => {
            setText(event.target.value);

            if (event.target.value) {
              tag.findInPage(event.target.value, { forward: true });
            } else {
              tag.stopFindInPage();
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
      </div>
    </div>
  );
}
