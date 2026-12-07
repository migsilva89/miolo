import { PortalContainer } from '@miolo/ui';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import styles from './module-style.module.css';
import { moduleStyleCopy } from './module-style.utils';
import type { ModuleStyleCopied } from '../../types/module.types';
import type { ReactNode } from 'react';

interface ModuleStyleProps {
  children: ReactNode;
}

export function ModuleStyle({ children }: ModuleStyleProps) {
  const host = useRef<HTMLDivElement>(null);
  const [portal, setPortal] = useState<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!portal) {
      return undefined;
    }

    let frame = 0;
    let known: ModuleStyleCopied = { key: '', names: [] };

    const sync = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        known = moduleStyleCopy(host.current, portal, known);
      });
    };

    const observer = new MutationObserver(sync);

    if (host.current) {
      observer.observe(host.current, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ['data-style', 'class', 'style'],
      });
    }

    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-look'] });
    document.addEventListener('load', sync, true);
    sync();

    return () => {
      observer.disconnect();
      document.removeEventListener('load', sync, true);
      cancelAnimationFrame(frame);
    };
  }, [portal]);

  return (
    <PortalContainer value={portal}>
      <div className={styles.scope} ref={host}>{children}</div>
      {createPortal(<div className={styles.portal} ref={setPortal} />, document.body)}
    </PortalContainer>
  );
}
