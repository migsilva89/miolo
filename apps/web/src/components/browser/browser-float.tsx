import { BotFace, Tooltip } from '@miolo/ui';
import { Globe, Maximize2, X } from 'lucide-react';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { browserAddressHost } from './browser-address.utils';
import styles from './browser-float.module.css';
import { browserFloatClamp, browserFloatStatus, browserFloatTab } from './browser-float.utils';
import { browserWatch, browserWatchVersion } from './browser-watch.utils';
import { browserZoomHold } from './browser-zoom.utils';
import { BROWSER_FLOAT_MARGIN, BROWSER_FLOAT_TOP, BROWSER_FLOAT_ZOOM } from './browser.constants';
import { browserDriver, browserFind, browserHide, browserShow } from './browser.utils';
import type { BrowserFloatDrag, BrowserFloatSpot } from '../../types/browser.types';
import type { BotSummary } from '@miolo/contracts';
import type { CSSProperties, PointerEvent } from 'react';

interface BrowserFloatProps {
  instanceId: string;
  bots: BotSummary[];
  isPaneOpen: boolean;
  onExpand: (tabId: string) => void;
}

export function BrowserFloat({ instanceId, bots, isPaneOpen, onExpand }: BrowserFloatProps) {
  const root = useRef<HTMLElement>(null);
  const slot = useRef<HTMLButtonElement>(null);
  const drag = useRef<BrowserFloatDrag | null>(null);
  const [spot, setSpot] = useState<BrowserFloatSpot>({ right: BROWSER_FLOAT_MARGIN, top: BROWSER_FLOAT_TOP });
  const [isDragging, setIsDragging] = useState(false);
  const [closed, setClosed] = useState<{ page: string; isLive: boolean } | null>(null);

  useSyncExternalStore(browserWatch, browserWatchVersion);

  const found = isPaneOpen ? null : browserFloatTab(browserFind(instanceId));
  const foundPage = found ? `${found.id}\n${found.address}` : null;
  const isFoundLive = found !== null && (found.holder !== null || browserDriver(found) !== null);

  if (closed !== null && (foundPage !== closed.page || (isFoundLive && !closed.isLive))) {
    setClosed(null);
  }

  const tab = found && closed === null ? found : null;
  const tabId = tab?.id ?? null;

  useEffect(() => {
    if (!tab) {
      return undefined;
    }

    const { tag } = tab;

    browserZoomHold(tag, instanceId, BROWSER_FLOAT_ZOOM);

    return () => browserZoomHold(tag, instanceId, null);
  }, [instanceId, tab]);

  useEffect(() => {
    const shown = slot.current;

    if (!shown || !tabId) {
      return;
    }

    browserShow(instanceId, shown, tabId);

    return () => browserHide(instanceId, shown);
  }, [instanceId, tabId]);

  if (!tab) {
    return null;
  }

  const user = tab.holder ?? tab.user;
  const bot = bots.find((candidate) => candidate.id === user?.botId) ?? null;
  const host = browserAddressHost(tab.address);
  const isWaiting = tab.holder !== null;
  const isLive = isWaiting || browserDriver(tab) !== null;
  // SAFETY: React passes custom properties (--float-right, --float-top) through style; CSSProperties only lacks their names.
  const spotStyle = { '--float-right': `${spot.right}px`, '--float-top': `${spot.top}px` } as CSSProperties;

  const dragStart = (event: PointerEvent<HTMLDivElement>) => {
    const box = root.current;
    const parent = box?.offsetParent;

    if (!box || !(parent instanceof HTMLElement) || event.button !== 0 || (event.target instanceof Element && event.target.closest('button'))) {
      return;
    }

    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      x: event.clientX,
      y: event.clientY,
      from: spot,
      room: { right: parent.clientWidth - box.offsetWidth, top: parent.clientHeight - box.offsetHeight },
    };
    setIsDragging(true);
  };

  const dragMove = (event: PointerEvent<HTMLDivElement>) => {
    const moving = drag.current;

    if (moving) {
      setSpot({
        right: browserFloatClamp(moving.from.right - (event.clientX - moving.x), moving.room.right),
        top: browserFloatClamp(moving.from.top + (event.clientY - moving.y), moving.room.top),
      });
    }
  };

  const dragEnd = () => {
    drag.current = null;
    setIsDragging(false);
  };

  return (
    <section
      aria-label={`${user?.name ?? 'A bot'}'s browser`}
      className={styles.root}
      data-resizing={isDragging || undefined}
      ref={root}
      style={spotStyle}
    >
      <div
        className={styles.head}
        onLostPointerCapture={dragEnd}
        onPointerCancel={dragEnd}
        onPointerDown={dragStart}
        onPointerMove={dragMove}
        onPointerUp={dragEnd}
      >
        {bot ? (
          <BotFace
            body={bot.face.body}
            color={bot.face.color}
            mood={isLive && !isWaiting ? 'thinking' : 'resting'}
            size={16}
          />
        ) : <Globe size={13} />}
        <span className={styles.name}>{user?.name ?? 'Browser'} · {host}</span>
        <span
          className={styles.live}
          data-done={isLive ? undefined : true}
          data-waiting={isWaiting || undefined}
        >{browserFloatStatus(isWaiting, isLive)}</span>
        <Tooltip content="Open in the Web pane" side="top">
          <button
            aria-label="Open in the Web pane"
            className={styles.tool}
            type="button"
            onClick={() => onExpand(tab.id)}
          ><Maximize2 size={12} /></button>
        </Tooltip>
        <Tooltip content="Hide until the bot moves in this page; it carries on" side="top">
          <button
            aria-label="Hide the floating browser"
            className={styles.tool}
            type="button"
            onClick={() => setClosed({ page: `${tab.id}\n${tab.address}`, isLive })}
          ><X size={13} /></button>
        </Tooltip>
      </div>
      <button
        data-browser-passthrough
        aria-label={`Open ${host} in the Web pane`}
        className={styles.page}
        ref={slot}
        type="button"
        onClick={() => onExpand(tab.id)}
      />
      <p className={styles.foot}>{isWaiting ? `${user?.name ?? 'The bot'} is waiting for you: finish on the page, then press Continue in the chat.` : tab.title || tab.address}</p>
    </section>
  );
}
