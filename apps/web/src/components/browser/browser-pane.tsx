import { BotFace, COLOR_BY_ID, DropdownMenu, Tooltip } from '@miolo/ui';
import { ArrowLeft, ArrowRight, Ellipsis, Globe, Plus, RotateCw, Star, X } from 'lucide-react';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useBrowserZoom } from '../../hooks/use-browser-zoom';
import { rpc } from '../../services/rpc/rpc.client';
import { chatDraftOffer } from '../chat/chat-draft.utils';
import { browserAddressHost, browserAddressSearchFrom } from './browser-address.utils';
import { BrowserBookmarks } from './browser-bookmarks';
import { BrowserDownloadBadge } from './browser-download';
import { BrowserFind } from './browser-find';
import { browserFindOpen } from './browser-find.utils';
import { BrowserLogin } from './browser-login';
import { browserMenuAskSet } from './browser-menu.utils';
import styles from './browser-pane.module.css';
import { browserReady, browserReadyDo } from './browser-ready.utils';
import { BrowserTabIcon } from './browser-tab-icon';
import { BrowserZoomBadge, BrowserZoomRow, BrowserZoomToast } from './browser-zoom';
import { browserActive, browserCloseTab, browserDriver, browserEntry, browserHide, browserIsAvailable, browserNewTab, browserOpen, browserSelectTab, browserShow, browserTakeOver } from './browser.utils';
import type { Bookmark, BotSummary } from '@miolo/contracts';
import type { CSSProperties, ReactNode } from 'react';

interface BrowserPaneProps {
  instanceId: string;
  browserId?: string;
  bots?: BotSummary[];
  end?: ReactNode;
  onClose?: () => void;
  onOpenBot?: (botId: string) => void;
}

export function BrowserPane({ instanceId, browserId = instanceId, bots = [], end, onClose, onOpenBot }: BrowserPaneProps) {
  const slot = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const isAvailable = browserIsAvailable();

  useSyncExternalStore(
    (onChange) => {
      if (!isAvailable) {
        return () => undefined;
      }

      const { listeners } = browserEntry(browserId);

      listeners.add(onChange);

      return () => listeners.delete(onChange);
    },
    () => (isAvailable ? browserEntry(browserId).version : 0),
  );
  const [typed, setTyped] = useState<string | null>(null);
  const [bookmarks, setBookmarks] = useState<Bookmark[] | null>(null);
  const zoom = useBrowserZoom(browserId, isAvailable);

  const loadBookmarks = async () => {
    setBookmarks(await rpc.bookmarks.list({ instanceId }).catch(() => []));
  };

  useEffect(() => {
    void rpc.bookmarks.list({ instanceId }).then(setBookmarks, () => setBookmarks([]));
  }, [instanceId]);

  useEffect(() => {
    const slotShown = slot.current;

    if (!slotShown || !isAvailable) {
      return;
    }

    browserShow(browserId, slotShown);

    void rpc.system.info().then((info) => {
      browserAddressSearchFrom(info.browserHome);

      if (!browserActive(browserEntry(browserId)).address) {
        browserOpen(browserId, info.browserHome);
      }
    }, () => undefined);

    return () => browserHide(browserId, slotShown);
  }, [browserId, isAvailable]);

  useEffect(() => {
    const browserPaneFind = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey || event.key.toLowerCase() !== 'f' || !root.current?.contains(document.activeElement)) {
        return;
      }

      event.preventDefault();
      browserFindOpen(browserId);
    };

    window.addEventListener('keydown', browserPaneFind);

    return () => window.removeEventListener('keydown', browserPaneFind);
  }, [browserId]);

  useEffect(() => browserMenuAskSet(browserId, onOpenBot ? {
    bots: bots.map((bot) => ({ id: bot.id, name: bot.name })),
    onAsk: (botId, text) => {
      chatDraftOffer(instanceId, botId, text);
      onOpenBot(botId);
    },
  } : null), [browserId, instanceId, bots, onOpenBot]);

  if (!isAvailable) {
    return <p className={styles.note}>The browser works inside the Miolo window.</p>;
  }

  const entry = browserEntry(browserId);
  const active = browserActive(entry);
  const { tag, address } = active;
  const driver = active.holder ? null : browserDriver(active);
  const holderBot = active.holder ? bots.find((bot) => bot.id === active.holder?.botId) ?? null : null;
  const botOf = (botId: string | undefined) => bots.find((bot) => bot.id === botId) ?? null;
  const driverBot = botOf(driver?.botId);
  // SAFETY: React passes the custom property --bot through style; CSSProperties only lacks its name.
  const botInk = (bot: BotSummary | null) => (bot ? { '--bot': COLOR_BY_ID.get(bot.face.color)?.hex } as CSSProperties : undefined);
  const newPage = () => void rpc.system.info().then((info) => browserNewTab(browserId, info.browserHome), () => browserNewTab(browserId, ''));
  const canGo = browserReady(tag) ? { back: tag.canGoBack(), forward: tag.canGoForward() } : { back: false, forward: false };
  const starred = bookmarks?.find((item) => item.address === address) ?? null;

  const bookmarkChange = async (change: () => Promise<void>) => {
    await change().catch(() => undefined);
    await loadBookmarks();
  };

  const openBookmark = (target: string, isNewTab: boolean) => {
    if (isNewTab) {
      browserNewTab(browserId, target);
    } else {
      browserOpen(browserId, target);
    }
  };

  return (
    <div className={styles.root} ref={root}>
      <div className={styles.head}>
        <div
          aria-label="Tabs"
          className={styles.tabs}
          role="tablist"
        >
          {entry.tabs.map((tab) => {
            const user = botOf(tab.user?.botId);

            return (
              <span
                className={styles.tab}
                data-active={tab.id === active.id || undefined}
                data-driven={browserDriver(tab) ? '' : undefined}
                key={tab.id}
                style={botInk(user)}
              >
                <button
                  aria-selected={tab.id === active.id}
                  className={styles.tabPick}
                  role="tab"
                  title={tab.address || 'New tab'}
                  type="button"
                  onAuxClick={(event) => {
                    if (event.button === 1) {
                      browserCloseTab(browserId, tab.id);
                    }
                  }}
                  onClick={() => browserSelectTab(browserId, tab.id)}
                >
                  {user ? (
                    <BotFace
                      body={user.face.body}
                      color={user.face.color}
                      label={`${user.name} uses this tab`}
                      mood={browserDriver(tab) ? 'thinking' : 'resting'}
                      size={16}
                    />
                  ) : <BrowserTabIcon icon={tab.icon} isLoading={tab.isLoading} />}
                  <span className={styles.tabName}>{tab.title || browserAddressHost(tab.address)}</span>
                </button>
                <button
                  aria-label={`Close ${tab.title || browserAddressHost(tab.address)}`}
                  className={styles.tabClose}
                  type="button"
                  onClick={() => browserCloseTab(browserId, tab.id)}
                ><X size={12} /></button>
              </span>
            );
          })}
          {bookmarks?.length ? (
            <DropdownMenu
              align="start"
              items={[
                { label: 'New page', icon: <Plus size={14} />, onSelect: newPage },
                ...bookmarks.map((item, index) => ({
                  label: item.title || browserAddressHost(item.address),
                  icon: <Globe size={14} />,
                  separatorBefore: index === 0,
                  onSelect: () => browserNewTab(browserId, item.address),
                })),
              ]}
              label="New page or bookmark"
              trigger={(
                <button
                  aria-label="New page or bookmark"
                  className={styles.tool}
                  type="button"
                ><Plus size={15} /></button>
              )}
            />
          ) : (
            <Tooltip content="New page" side="bottom">
              <button
                aria-label="New page"
                className={styles.tool}
                type="button"
                onClick={newPage}
              ><Plus size={15} /></button>
            </Tooltip>
          )}
        </div>
        {end}
        {onClose ? (
          <Tooltip content="Hide the browser" side="top">
            <button
              aria-label="Hide the browser"
              className={styles.tool}
              type="button"
              onClick={onClose}
            ><X size={15} /></button>
          </Tooltip>
        ) : null}
      </div>
      <form
        className={styles.bar}
        onSubmit={(event) => {
          event.preventDefault();

          if (typed?.trim()) {
            browserOpen(browserId, typed);
          }

          setTyped(null);
          event.currentTarget.querySelector('input')?.blur();
        }}
      >
        <Tooltip content="Back" side="top">
          <button
            aria-label="Back"
            className={styles.tool}
            disabled={!canGo.back}
            type="button"
            onClick={() => tag.goBack()}
          ><ArrowLeft size={15} /></button>
        </Tooltip>
        <Tooltip content="Forward" side="top">
          <button
            aria-label="Forward"
            className={styles.tool}
            disabled={!canGo.forward}
            type="button"
            onClick={() => tag.goForward()}
          ><ArrowRight size={15} /></button>
        </Tooltip>
        <Tooltip content={active.isLoading ? 'Stop' : 'Reload'} side="top">
          <button
            aria-label={active.isLoading ? 'Stop' : 'Reload'}
            className={styles.tool}
            type="button"
            onClick={() => browserReadyDo(tag, () => (active.isLoading ? tag.stop() : tag.reload()))}
          >{active.isLoading ? <X size={15} /> : <RotateCw size={14} />}</button>
        </Tooltip>
        <span className={styles.addressBox}>
          <input
            aria-label="Address"
            className={styles.address}
            placeholder="Type an address or search"
            spellCheck={false}
            value={typed ?? address}
            onBlur={() => setTyped(null)}
            onChange={(event) => setTyped(event.target.value)}
            onFocus={(event) => event.target.select()}
          />
          <BrowserDownloadBadge instanceId={browserId} />
          <BrowserZoomBadge instanceId={browserId} zoom={zoom} />
        </span>
        <Tooltip content={starred ? 'Remove the bookmark' : 'Bookmark this page'} side="top">
          <button
            aria-label={starred ? 'Remove the bookmark' : 'Bookmark this page'}
            aria-pressed={starred !== null}
            className={styles.tool}
            disabled={!address}
            type="button"
            onClick={() => void bookmarkChange(async () => {
              if (starred) {
                await rpc.bookmarks.remove({ instanceId, bookmarkId: starred.id });
              } else {
                await rpc.bookmarks.add({
                  instanceId,
                  title: active.title || browserAddressHost(address),
                  address,
                });
              }
            })}
          ><Star className={starred ? styles.starred : undefined} size={14} /></button>
        </Tooltip>
        <DropdownMenu
          header={<BrowserZoomRow instanceId={browserId} zoom={zoom} />}
          items={[
            { label: 'Open in your browser', disabled: !address, onSelect: () => void rpc.system.openUrl({ url: address }) },
            { label: 'Copy address', disabled: !address, onSelect: () => void navigator.clipboard.writeText(address).catch(() => undefined) },
            { label: 'Close tab', separatorBefore: true, onSelect: () => browserCloseTab(browserId, active.id) },
          ]}
          label="More"
          trigger={(
            <button
              aria-label="More"
              className={styles.tool}
              type="button"
            ><Ellipsis size={15} /></button>
          )}
        />
      </form>
      <BrowserBookmarks
        bookmarks={bookmarks}
        onMove={(item, to) => void bookmarkChange(async () => rpc.bookmarks.move({
          instanceId,
          bookmarkId: item.id,
          to,
        }))}
        onOpen={openBookmark}
        onRemove={(item) => void bookmarkChange(async () => rpc.bookmarks.remove({ instanceId, bookmarkId: item.id }))}
        onRename={(item, title) => void bookmarkChange(async () => rpc.bookmarks.rename({
          instanceId,
          bookmarkId: item.id,
          title,
        }))}
      />
      {active.holder ? (
        <div className={styles.driver} style={botInk(holderBot)}>
          {holderBot ? (
            <BotFace
              body={holderBot.face.body}
              color={holderBot.face.color}
              mood="resting"
              size={18}
            />
          ) : null}
          <span className={styles.driverText}>{active.holder.name} is waiting for you on this page. Press Continue in the chat when you are done.</span>
        </div>
      ) : null}
      {driver ? (
        <div className={styles.driver} style={botInk(driverBot)}>
          {driverBot ? (
            <BotFace
              body={driverBot.face.body}
              color={driverBot.face.color}
              mood="thinking"
              size={18}
            />
          ) : null}
          <span className={styles.driverText}>{driver.name} is using this page</span>
          <button
            className={styles.takeOver}
            type="button"
            onClick={() => {
              browserTakeOver(instanceId, active.id);
              void rpc.bots.stop({ instanceId, botId: driver.botId }).catch(() => undefined);
            }}
          >Take over</button>
        </div>
      ) : null}
      {driver ? null : <BrowserLogin tab={active} />}
      <BrowserFind browserId={browserId} tab={active} />
      <div
        className={styles.page}
        ref={slot}
      >
        {active.problem ? (
          <div className={styles.problem} role="alert">
            <h3>This page did not open</h3>
            <p>{active.problem}</p>
            <p>Check the address and your internet connection.</p>
            <button
              className={styles.retry}
              type="button"
              onClick={() => browserOpen(browserId, address)}
            >Try again</button>
          </div>
        ) : null}
      </div>
      <BrowserZoomToast instanceId={browserId} />
    </div>
  );
}
