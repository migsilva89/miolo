import { BROWSER_LINK_EVENT } from '@miolo/contracts';
import { DropdownMenu } from '@miolo/ui';
import { ExternalLink, Globe } from 'lucide-react';
import { useEffect, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import { browserLinkEvent } from '../../types/browser.types';
import styles from './space-board.module.css';
import type { MouseEvent, ReactNode } from 'react';

interface SpaceBoardLinksProps {
  children: ReactNode;
  onLink: (url: string) => void;
  onPress: (x: number, y: number) => void;
}

export function SpaceBoardLinks({ children, onLink, onPress }: SpaceBoardLinksProps) {
  const [menu, setMenu] = useState<{ url: string; x: number; y: number } | null>(null);

  useEffect(() => {
    const onPopup = (event: Event) => {
      const url = browserLinkEvent.safeParse(event).data?.detail;

      if (!url) {
        return;
      }

      event.stopImmediatePropagation();
      onLink(url);
    };

    addEventListener(BROWSER_LINK_EVENT, onPopup);

    return () => removeEventListener(BROWSER_LINK_EVENT, onPopup);
  }, [onLink]);

  const linkOf = (event: MouseEvent): string | null => {
    const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
    const href = link instanceof HTMLAnchorElement ? link.href : '';

    return /^https?:/iu.test(href) ? href : null;
  };

  const placeOf = (target: EventTarget, x = 0, y = 0) => {
    const box = target instanceof Element ? target.getBoundingClientRect() : null;

    if (x !== 0 || y !== 0 || !box) {
      return { x, y };
    }

    return { x: box.left + box.width / 2, y: box.bottom };
  };

  return (
    <div
      className={styles.links}
      onClickCapture={(event) => {
        const url = linkOf(event);

        if (url) {
          event.preventDefault();
          event.stopPropagation();
          onLink(url);
        }
      }}
      onContextMenu={(event) => {
        const url = linkOf(event);

        if (url) {
          event.preventDefault();
          setMenu({ url, ...placeOf(event.target, event.clientX, event.clientY) });
        }
      }}
      onKeyDownCapture={(event) => {
        if (event.key !== 'Enter' && event.key !== ' ') {
          return;
        }

        const { x, y } = placeOf(event.target);

        onPress(x, y);
      }}
      onPointerDownCapture={(event) => onPress(event.clientX, event.clientY)}
    >
      {children}
      {menu ? (
        <span className={styles.linkMenu} style={{ left: menu.x, top: menu.y }}>
          <DropdownMenu
            open
            align="start"
            items={[
              { label: 'Open in Miolo', icon: <Globe size={14} />, onSelect: () => onLink(menu.url) },
              { label: 'Open in your browser', icon: <ExternalLink size={14} />, onSelect: () => void rpc.system.openUrl({ url: menu.url }).catch(() => undefined) },
            ]}
            label="Link"
            trigger={<span className={styles.linkAnchor} />}
            onOpenChange={(isOpen) => setMenu(isOpen ? menu : null)}
          />
        </span>
      ) : null}
    </div>
  );
}
