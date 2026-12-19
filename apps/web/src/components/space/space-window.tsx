import { Dialog, DialogContent } from '@miolo/ui';
import { useState } from 'react';
import { useOpenTodos } from '../../hooks/use-open-todos';
import { useWindowSize } from '../../hooks/use-window-size';
import { rpc } from '../../services/rpc/rpc.client';
import { SPACE_BOT_PANE_TITLES, SPACE_HEADED_PANES, SPACE_PANE_TITLES } from '../../types/space.types';
import { ArtifactPane } from '../artifact/artifact-pane';
import { BrowserFloat } from '../browser/browser-float';
import { BrowserPane } from '../browser/browser-pane';
import { browserIsAvailable, browserKey, browserOpen, browserSelectTab } from '../browser/browser.utils';
import { ChatRoot } from '../chat/chat-root';
import { ChatTrace } from '../chat/chat-trace';
import { chatEscape } from '../chat/chat.utils';
import frame from '../dialog/dialog-frame.module.css';
import { FileView } from '../file/file-view';
import { fileLinkOf } from '../file/file.utils';
import { TerminalStrip } from '../terminal/terminal-strip';
import { WorkflowPanel } from '../workflow/workflow-panel';
import { SpaceBar } from './space-bar';
import { SpaceBoard } from './space-board';
import { SpaceBotPane } from './space-bot-pane';
import { SpaceMedia } from './space-media';
import { SpacePaneTools } from './space-pane-tools';
import { SpaceRail } from './space-rail';
import { SpaceSend } from './space-send';
import { SpaceSettings } from './space-settings';
import { SpaceSpaces } from './space-spaces';
import { SpaceSplit } from './space-split';
import styles from './space-window.module.css';
import { spaceAskOther, spaceAskOwn, spaceChatSpaces, spaceTabClose, spaceTabOf, spaceTabOpen, spaceTabPane, spaceTabsOpen, spaceWindowBots, spaceWindowKind, spaceWindowPaneClose } from './space.utils';
import type { SpacePane, SpaceTab, SpaceView } from '../../types/space.types';
import type { InstanceSummary } from '@miolo/contracts';
import type { ViewAskOptions } from '@miolo/module-kit';
import type { CSSProperties, ReactNode } from 'react';

interface SpaceWindowProps {
  instance: InstanceSummary | null;
  instances: InstanceSummary[];
  view: SpaceView | null;
  strip: ReactNode;
  onView: (view: SpaceView | null) => void;
  onChanged: () => Promise<void>;
}

export function SpaceWindow({ instance, instances, view, strip, onView, onChanged }: SpaceWindowProps) {
  const [shown, setShown] = useState({ instance, view });
  const kind = spaceWindowKind(instance ?? shown.instance, view ?? shown.view, instances);
  const { size, onGripDown } = useWindowSize(kind, instance !== null && view !== null);
  // SAFETY: React passes custom properties (--space-w, --space-h) through style; CSSProperties only lacks their names.
  const sizeStyle = size ? { '--space-w': `${size.width}px`, '--space-h': `${size.height}px` } as CSSProperties : undefined;

  const openTodos = useOpenTodos(instance);
  const [isTerminalFull, setIsTerminalFull] = useState(false);

  if (instance && view && (instance !== shown.instance || view !== shown.view)) {
    setShown({ instance, view });
  }

  const space = instance ?? shown.instance;
  const current = view ?? shown.view;

  if (!space || !current) {
    return null;
  }

  const { isAlone, isLoose, bots, bot, managed, shown: shownSpace, isPage, isChatShown, isTerminalShown, spaceLabel, pane, botPane, isBleed } = spaceWindowBots(
    space,
    current,
    instances,
  );

  const set = (change: Partial<SpaceView>) => onView({ ...current, ...change });
  const closePane = spaceWindowPaneClose(isLoose, bot === null, isChatShown, set);
  const openPane = (next: SpacePane, change: Partial<SpaceView> = {}) => set({ ...spaceTabOpen(current, pane, next), ...change });
  const setPane = (next: SpacePane | null) => (next === null ? set(isChatShown ? { pane: null } : { pane: null, isChatHidden: false }) : openPane(next));

  const closeTab = (tab: SpaceTab) => {
    const change = spaceTabClose(current, pane, tab, isChatShown);

    if (change.pane === null && !closePane) {
      onView(null);
    } else {
      set(change);
    }
  };

  const tabs = spaceTabsOpen(current, pane);
  const shownTab = spaceTabOf(pane);

  const closeShown = () => {
    if (shownTab) {
      closeTab(shownTab);
    } else {
      setPane(null);
    }
  };

  const maximize = (isCorner: boolean) => (pane ? (
    <SpacePaneTools
      isCorner={isCorner}
      maximize={isAlone || !bot ? null : { isMaximized: !isChatShown, onToggle: () => set({ isChatHidden: isChatShown }) }}
      name={pane === 'bot' ? SPACE_BOT_PANE_TITLES[botPane ?? 'settings'] : SPACE_PANE_TITLES[pane]}
      onClose={pane === 'board' && !isChatShown ? null : closeShown}
    />
  ) : null);

  const askBot = (text: string, options?: ViewAskOptions) => spaceAskOther(instances, text, options, onView)
    || spaceAskOwn({ instanceId: space.id, botId: bot?.id ?? null }, text, set, () => openPane('bot', { botPane: 'new' }));

  const openLink = (url: string) => {
    const fileUrl = fileLinkOf(url);

    if (fileUrl) {
      openPane('file', { fileUrl });
    } else if (browserIsAvailable()) {
      browserOpen(browserKey(space.id, current.botId), url);
      openPane('web');
    } else {
      void rpc.system.openUrl({ url }).catch(() => undefined);
    }
  };

  const openBrowserTab = (tabId: string) => {
    if (browserIsAvailable()) {
      browserSelectTab(browserKey(space.id, current.botId), tabId);
    }

    openPane('web');
  };

  const paneBody = () => {
    if (pane === 'board') {
      return (
        <SpaceBoard
          instance={space}
          onAsk={askBot}
          onLink={openLink}
        />
      );
    }

    if (pane === 'spaces' && shownSpace) {
      return (
        <SpaceSpaces
          space={shownSpace}
          onAsk={askBot}
          onLink={openLink}
          onOpen={(instanceId) => onView({
            instanceId,
            botId: null,
            pane: 'board',
            isExpanded: current.isExpanded,
          })}
        />
      );
    }

    if (pane === 'web') {
      return (
        <BrowserPane
          bots={space.bots}
          browserId={browserKey(space.id, current.botId)}
          end={maximize(false)}
          instanceId={space.id}
          key={browserKey(space.id, current.botId)}
          onOpenBot={(botId) => set({ botId, isChatHidden: false })}
        />
      );
    }

    if (pane === 'whiteboards') {
      return (
        <ArtifactPane
          isBoards
          artifactId={current.artifactId ?? null}
          end={maximize(false)}
          instanceId={space.id}
          key={`${space.id}/whiteboards`}
          onArtifact={(artifactId) => set({ artifactId })}
          onLink={openLink}
        />
      );
    }

    if (pane === 'workflows') {
      return (
        <WorkflowPanel
          controls={maximize(false)}
          instanceId={space.id}
          instances={instances}
          key={`${space.id}/workflows`}
        />
      );
    }

    if (pane === 'artifacts' || pane === 'media') {
      return (
        <SpaceMedia
          end={maximize(false)}
          instanceId={space.id}
          isAlone={isAlone}
          pane={pane}
          view={current}
          onChange={set}
          onLink={openLink}
        />
      );
    }

    if (pane === 'file' && current.fileUrl) {
      return (
        <FileView
          end={maximize(false)}
          key={current.fileUrl}
          url={current.fileUrl}
        />
      );
    }

    if (pane === 'bot' && botPane === 'trace' && bot && current.trace) {
      return (
        <div className={styles.botTab}>
          <ChatTrace
            botId={bot.id}
            botName={bot.name}
            conversationId={current.trace.conversationId}
            from={current.trace.from}
            instanceId={space.id}
            key={`${bot.id}/${current.trace.from}/${current.trace.to}`}
            to={current.trace.to}
            tools={current.trace.tools}
          />
        </div>
      );
    }

    if (pane === 'bot' && botPane && botPane !== 'trace') {
      return (
        <div className={styles.botTab}>
          <SpaceBotPane
            bot={bot}
            page={current.settingsPage ?? null}
            pane={botPane}
            space={space}
            spaceLabel={spaceLabel}
            onChanged={onChanged}
            onCreated={(created) => set({
              ...spaceTabClose(current, pane, 'bot', true),
              botId: created,
              botPane: null,
              isChatHidden: false,
            })}
          />
        </div>
      );
    }

    if (pane === 'space') {
      return (
        <SpaceSettings
          instance={space}
          onBack={bot ? () => set({ pane: null, isChatHidden: false }) : null}
          onBot={(botId) => openPane('bot', {
            botId,
            isChatHidden: false,
            botPane: 'settings',
          })}
          onChanged={onChanged}
          onRemoved={async (removing) => {
            onView(null);
            await removing;
            await onChanged();
          }}
        />
      );
    }

    return null;
  };

  const chat = bot && isChatShown ? (
    <ChatRoot
      bot={bot}
      focusEntryId={current.entryId ?? null}
      instanceId={space.id}
      key={`${space.id}/${bot.id}`}
      spaces={spaceChatSpaces({
        isLoose,
        managed,
        pane,
        shown: shownSpace,
      }, set)}
      onArtifact={(artifact) => openPane(artifact.kind === 'whiteboard' ? 'whiteboards' : 'artifacts', { artifactId: artifact.id })}
      onBrowserTab={openBrowserTab}
      onLink={openLink}
      onSetting={(settingsPage) => openPane('bot', { botPane: 'settings', settingsPage })}
      onTerminal={() => set({ isTerminal: true })}
      onThread={(other) => set({ ...other, pane: null })}
      onTrace={(trace) => openPane('bot', { botPane: 'trace', trace })}
    />
  ) : null;

  const rail = (
    <SpaceRail
      botId={chat || (botPane && botPane !== 'new') ? bot?.id ?? null : null}
      botPane={botPane}
      bots={bots}
      canAdd={!isLoose}
      instanceId={space.id}
      openTodos={openTodos}
      viewsBot={bot}
      onBot={(botId) => set(chat && botId === bot?.id ? { isChatHidden: true } : {
        botId,
        isChatHidden: false,
        pane: pane === 'space' || botPane === 'new' ? null : pane,
      })}
      onBotPane={(next, botId) => (next === null ? closeTab('bot') : openPane('bot', { botPane: next, botId: botId ?? current.botId }))}
      onChanged={onChanged}
      onRemoved={(botId) => {
        if (isLoose) {
          onView(null);
        } else if (botId === bot?.id) {
          set({ botId: null, pane: null });
        }
      }}
    />
  );

  return (
    <Dialog
      open={instance !== null && view !== null}
      onOpenChange={(open) => {
        if (!open) {
          onView(null);
        }
      }}
    >
      <DialogContent
        bodyClassName={styles.body}
        className={`${frame.frame} ${styles.window}`}
        data-expanded={current.isExpanded || undefined}
        data-size={kind}
        description={space.state.reason}
        header={(
          <SpaceBar
            chatBot={bot}
            hasBoard={bots.length > 0}
            hasShelf={bots.length > 0}
            instance={space}
            isChatShown={chat !== null}
            isExpanded={current.isExpanded}
            isTerminal={isTerminalShown}
            loose={isLoose ? bot : null}
            pane={pane}
            send={(
              <SpaceSend
                instances={instances}
                key={current.pane}
                view={current}
                onSent={({ instanceId, botId }) => onView({
                  instanceId,
                  botId,
                  pane: null,
                  isExpanded: false,
                })}
              />
            )}
            shownTab={shownTab}
            strip={strip}
            tabs={tabs}
            onBotPane={() => (pane === 'bot' ? setPane(null) : openPane('bot', { botPane: current.botPane ?? 'settings' }))}
            onCloseTab={closeTab}
            onExpand={() => set({ isExpanded: !current.isExpanded })}
            onModelPage={() => openPane('bot', { botPane: 'settings', settingsPage: 'model' })}
            onPane={setPane}
            onTab={(tab) => openPane(spaceTabPane(tab, pane))}
            onTerminal={() => set({ isTerminal: !isTerminalShown })}
          />
        )}
        overlayClassName={frame.backdrop}
        style={sizeStyle}
        title={isLoose && bot ? bot.name : space.label}
        onEscapeKeyDown={(event) => {
          chatEscape(event);

          if (!event.defaultPrevented && (pane || isTerminalShown)) {
            event.preventDefault();
            set(pane ? { pane: null, isChatHidden: false } : { isTerminal: false });
          }
        }}
        onOpenAutoFocus={(event) => {
          const content = event.currentTarget;

          if (content instanceof HTMLElement) {
            event.preventDefault();
            (content.querySelector<HTMLTextAreaElement>('textarea[aria-label="Message"]') ?? content).focus();
          }
        }}
      >
        <SpaceSplit
          chat={chat}
          corner={SPACE_HEADED_PANES.has(pane) ? null : maximize(true)}
          isBleed={isBleed}
          isPage={isPage}
          isTerminalFull={isTerminalFull}
          pane={pane ? paneBody() : null}
          rail={rail}
          terminal={isTerminalShown ? (
            <TerminalStrip
              instanceId={space.id}
              isExpanded={isTerminalFull}
              onClose={() => set({ isTerminal: false })}
              onExpand={() => setIsTerminalFull(!isTerminalFull)}
            />
          ) : null}
        />
        <BrowserFloat
          bots={space.bots}
          instanceId={browserKey(space.id, current.botId)}
          isPaneOpen={pane === 'web'}
          key={browserKey(space.id, current.botId)}
          onExpand={openBrowserTab}
        />
        {current.isExpanded ? null : (
          <span
            data-browser-mask
            aria-hidden="true"
            className={frame.grip}
            onPointerDown={onGripDown}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
