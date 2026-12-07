import { usePaneWidth } from '../../hooks/use-pane-width';
import { SpaceSide } from './space-side';
import styles from './space-window.module.css';
import type { CSSProperties, ReactNode } from 'react';

interface SpaceSplitProps {
  rail: ReactNode;
  chat: ReactNode;
  pane: ReactNode;
  terminal: ReactNode;
  corner: ReactNode;
  isTerminalFull: boolean;
  isBleed: boolean;
  isPage: boolean;
}

export function SpaceSplit({ rail, chat, pane, terminal, corner, isTerminalFull, isBleed, isPage }: SpaceSplitProps) {
  const { width, min, onHandleDown, onHandleKey } = usePaneWidth();
  // SAFETY: React passes the custom property --pane-w through style; CSSProperties only lacks its name.
  const paneStyle = { '--pane-w': width === null ? undefined : `${width}px` } as CSSProperties;

  return (
    <div className={styles.layout} style={paneStyle}>
      {rail}
      {chat ? (
        <div
          className={styles.chat}
          id="space-chat"
          role="tabpanel"
        >
          {chat}
        </div>
      ) : null}
      {chat && (pane || terminal) ? (
        <button
          data-browser-mask
          data-side
          aria-label={`Resize the side pane (${width ?? 'half'} of at least ${min} pixels; arrow keys move it)`}
          className={styles.handle}
          type="button"
          onKeyDown={onHandleKey}
          onPointerDown={onHandleDown}
        />
      ) : null}
      {pane && isPage ? <div className={styles.page}>{pane}</div> : null}
      {(pane || terminal) && !isPage ? (
        <div className={chat ? styles.pane : styles.paneOnly} data-sized={width === null ? undefined : ''}>
          <SpaceSide
            corner={corner}
            isBleed={isBleed}
            isTerminalFull={isTerminalFull}
            pane={pane}
            terminal={terminal}
          />
        </div>
      ) : null}
    </div>
  );
}
