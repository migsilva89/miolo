import { BOT_NO_SPACE } from '@miolo/contracts';
import { Tooltip } from '@miolo/ui';
import { ChartNoAxesColumn, Globe, Images, PenLine } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useBotConversationsPickWaiting } from '../../hooks/use-bot-conversations';
import { useBrain } from '../../hooks/use-brain';
import { useBrowserJobs } from '../../hooks/use-browser-jobs';
import { useDockForward } from '../../hooks/use-dock-forward';
import { useDockOpen } from '../../hooks/use-dock-open';
import { useInstances } from '../../hooks/use-instances';
import { useModuleIcons } from '../../hooks/use-module-icons';
import { useSpaceLook } from '../../hooks/use-space-look';
import { useSpaceSwitch } from '../../hooks/use-space-switch';
import { useWorkflowState } from '../../hooks/use-workflow-state';
import { rpc } from '../../services/rpc/rpc.client';
import { BrainCentre } from '../brain/brain-centre';
import { browserForget } from '../browser/browser.utils';
import { chatOpenUrl } from '../chat/chat.utils';
import { fileLinkOf } from '../file/file.utils';
import { NotesRoot } from '../notes/notes-root';
import { SettingsRoot } from '../settings/settings-root';
import { SpaceLook } from '../space/space-look';
import { SpaceNav } from '../space/space-nav';
import { SpaceWindow } from '../space/space-window';
import { spaceLastSave, spaceLastView } from '../space/space.utils';
import { UsageDialog } from '../usage/usage-dialog';
import { WelcomeRoot } from '../welcome/welcome-root';
import { WorkflowRoot } from '../workflow/workflow-root';
import { HomeAddMenu } from './home-add-menu';
import { HomeBots } from './home-bots';
import { HomeLimits } from './home-limits';
import { HomeMini } from './home-mini';
import { HomeOrbit } from './home-orbit';
import styles from './home-root.module.css';
import { HomeSearch } from './home-search';
import { HomeStarting } from './home-starting';
import { HomeSupport } from './home-support';
import { HomeSwitch } from './home-switch';
import toolStyles from './home-tools.module.css';
import { HomeUpdate } from './home-update';
import { HOME_LOOSE, homeBotPane, homeNavView } from './home.utils';
import type { BrainLit } from '../../types/brain.types';
import type { SpaceView } from '../../types/space.types';
import type { ScreenPoint } from '../brain/hub/BrainScene';
import type { BotTarget } from '@miolo/contracts';

export function HomeRoot() {
  const { instances, failure, reload } = useInstances();
  const known = instances ?? [];

  useBrowserJobs();
  const looking = useSpaceLook(known);
  const [view, setView] = useState<SpaceView | null>(null);
  const open = instances?.find((instance) => instance.id === view?.instanceId) ?? (view?.instanceId === BOT_NO_SPACE ? HOME_LOOSE : null);
  const shown = instances?.filter((instance) => instance.enabled) ?? [];
  const brain = useBrain(known);
  const pins = useRef(new Map<string, ScreenPoint>());
  const [lit, setLit] = useState<BrainLit | null>(null);
  const [welcoming, setWelcoming] = useState(false);
  const [spaceRequest, setSpaceRequest] = useState(0);
  const [isSearching, setIsSearching] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const workflowState = useWorkflowState();
  const [workflowOpen, setWorkflowOpen] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    if (!instances) {
      return;
    }

    browserForget(instances.map((instance) => instance.id));
  }, [instances]);

  useEffect(() => {
    const homeSearchKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'k' || !(event.metaKey || event.ctrlKey)) {
        return;
      }

      event.preventDefault();
      setIsSearching(true);
    };

    window.addEventListener('keydown', homeSearchKey);

    return () => window.removeEventListener('keydown', homeSearchKey);
  }, []);

  useEffect(() => {
    void rpc.welcome.state().then(({ show }) => {
      if (!show) {
        return;
      }

      setWelcoming(true);
      void rpc.welcome.start();
    }, () => undefined);
  }, []);

  const pickWaiting = useBotConversationsPickWaiting(known);
  const icons = useModuleIcons();
  const [mini, setMini] = useState<{ instanceId: string; botId: string; anchor: HTMLElement } | null>(null);
  const miniBot = instances?.find((instance) => instance.id === mini?.instanceId)?.bots.find((bot) => bot.id === mini?.botId) ?? null;

  const openCard = (instanceId: string, botId?: string, anchor?: HTMLElement) => {
    pickWaiting(instanceId, botId);
    if (botId && anchor) {
      const isSame = mini?.instanceId === instanceId && mini.botId === botId;

      setMini(isSame ? null : {
        instanceId,
        botId,
        anchor,
      });

      return;
    }

    setMini(null);
    setView(botId ? {
      instanceId,
      botId,
      pane: homeBotPane(known, { instanceId, botId }),
      isExpanded: false,
    } : spaceLastView(instanceId));
  };

  const switcher = useSpaceSwitch(instances, view, (next) => {
    setMini(null);
    setView(next);
  });

  const leaveSpace = (instanceId: string | null) => {
    if (view && view.instanceId !== instanceId) {
      spaceLastSave(view);
    }
  };

  const openBot = (instanceId: string, botId: string) => {
    leaveSpace(instanceId);
    openCard(instanceId, botId);
  };

  const navOpen = (instanceId: string, botId: string | null) => {
    pickWaiting(instanceId, botId);
    leaveSpace(instanceId);
    setMini(null);
    setView(homeNavView(known, { instanceId, botId }, view));
  };

  const openMiniLink = (url: string, { instanceId, botId }: { instanceId: string; botId: string }) => {
    const fileUrl = fileLinkOf(url);

    if (!fileUrl) {
      chatOpenUrl(url);

      return;
    }

    setMini(null);
    setView({
      instanceId,
      botId,
      pane: 'file',
      fileUrl,
      isExpanded: false,
    });
  };

  const openChat = async (bot: BotTarget) => {
    pickWaiting(bot.instanceId, bot.botId);
    await reload();
    setMini(null);
    setView({
      ...bot,
      pane: homeBotPane(known, bot),
      isExpanded: false,
    });
  };

  useDockOpen(openCard);
  useDockForward();

  const isWelcomeShown = welcoming && instances !== null;

  return (
    <>
      <main className={styles.stage} inert={isWelcomeShown}>
        {brain ? (
          <BrainCentre
            instances={shown}
            lit={lit}
            paused={open !== null}
            pins={pins}
            view={brain}
            onFocus={setLit}
            onOpen={openCard}
          />
        ) : <div aria-hidden="true" className={styles.centre} />}
        <HomeOrbit
          instances={known}
          lit={lit}
          paused={open !== null}
          pins={pins}
          spaces={brain?.spaces ?? {}}
          onLight={setLit}
          onOpen={openCard}
          onPlaced={reload}
        />
        <header className={styles.bar}>
          <HomeAddMenu
            instances={known}
            key={spaceRequest}
            opensAtSpace={spaceRequest > 0}
            onAdded={async (instanceId) => {
              await reload();
              setView({
                instanceId,
                botId: null,
                pane: 'space',
                isExpanded: false,
              });
            }}
            onChat={openChat}
          />
          <span aria-hidden="true" className={toolStyles.divider} />
          <HomeBots
            approvals={workflowState.asking}
            instances={known}
            onAsk={(bot, anchor) => openCard(bot.instanceId, bot.botId, anchor)}
            onChat={(bot) => void openChat(bot)}
            onRoutines={(bot) => {
              setMini(null);
              setView({
                ...bot,
                pane: 'bot',
                botPane: 'agenda',
                isExpanded: false,
              });
            }}
            onWorkflow={setWorkflowOpen}
          />
          <div className={toolStyles.tools}>
            <WorkflowRoot
              instances={known}
              openId={workflowOpen}
              state={workflowState}
              onOpen={setWorkflowOpen}
            />
            <NotesRoot />
          </div>
          <span aria-hidden="true" className={toolStyles.divider} />
          <div className={toolStyles.tools}>
            <Tooltip content="Web" side="bottom">
              <button
                aria-label="Web"
                className={toolStyles.tool}
                type="button"
                onClick={() => setView({
                  instanceId: BOT_NO_SPACE,
                  botId: null,
                  pane: 'web',
                  isExpanded: false,
                })}
              ><Globe size={16} /></button>
            </Tooltip>
            <Tooltip content="Whiteboards" side="bottom">
              <button
                aria-label="Whiteboards"
                className={toolStyles.tool}
                type="button"
                onClick={() => setView({
                  instanceId: BOT_NO_SPACE,
                  botId: null,
                  pane: 'whiteboards',
                  isExpanded: false,
                })}
              ><PenLine size={16} /></button>
            </Tooltip>
            <Tooltip content="Media" side="bottom">
              <button
                aria-label="Media"
                className={toolStyles.tool}
                type="button"
                onClick={() => setView({
                  instanceId: BOT_NO_SPACE,
                  botId: null,
                  pane: 'media',
                  isExpanded: false,
                })}
              ><Images size={16} /></button>
            </Tooltip>
            <HomeSupport />
          </div>
          <HomeUpdate />
          <SettingsRoot
            instances={known}
            isOpen={isSettingsOpen}
            setIsOpen={setIsSettingsOpen}
            onAddSpace={() => setSpaceRequest((count) => count + 1)}
            onChanged={reload}
            onChat={(bot) => void openChat(bot)}
            onMedia={(instanceId) => setView({
              instanceId,
              botId: null,
              pane: 'media',
              isExpanded: false,
            })}
            onOpen={(instanceId, editing) => setView({
              instanceId,
              botId: null,
              pane: editing ? 'space' : 'board',
              isExpanded: false,
            })}
            onWelcome={() => setWelcoming(true)}
          />
        </header>
        <div className={styles.limits}>
          <HomeLimits />
          <UsageDialog
            trigger={(
              <button
                aria-label="Open Usage"
                className={toolStyles.tool}
                title="Usage"
                type="button"
              >
                <ChartNoAxesColumn size={15} />
              </button>
            )}
          />
        </div>
        {failure ? <p className={styles.empty}>Cannot reach the Miolo service: {failure}</p> : null}
        <HomeStarting isReady={instances !== null || Boolean(failure)} />
        {instances?.length === 0 && !welcoming ? <p className={styles.empty}>No spaces yet. Add one with the + at the top.</p> : null}
        {mini && miniBot ? (
          <HomeMini
            anchor={mini.anchor}
            bot={miniBot}
            instanceId={mini.instanceId}
            key={`${mini.instanceId}/${mini.botId}`}
            onArtifact={(artifact) => {
              setMini(null);
              setView({
                instanceId: mini.instanceId,
                botId: mini.botId,
                pane: artifact.kind === 'whiteboard' ? 'whiteboards' : 'artifacts',
                artifactId: artifact.id,
                isExpanded: false,
              });
            }}
            onClose={() => setMini(null)}
            onLink={(url) => openMiniLink(url, mini)}
            onOpen={() => openCard(mini.instanceId, mini.botId)}
            onThread={(other) => openCard(other.instanceId, other.botId)}
          />
        ) : null}
        <SpaceWindow
          instance={open}
          instances={known}
          nav={view && (view.instanceId !== BOT_NO_SPACE || view.botId) ? (
            <SpaceNav
              botId={view.botId}
              currentId={view.instanceId}
              icons={icons}
              instances={known}
              onAddSpace={() => {
                leaveSpace(null);
                setView(null);
                setSpaceRequest((count) => count + 1);
              }}
              onBot={navOpen}
              onOrder={async (instanceIds) => {
                await rpc.instances.reorder({ instanceIds });
                await reload();
              }}
              onSettings={() => setIsSettingsOpen(true)}
              onSpace={(instanceId) => navOpen(instanceId, null)}
            />
          ) : null}
          view={view}
          onChanged={reload}
          onView={(next) => {
            leaveSpace(next?.instanceId ?? null);
            setView(next);
          }}
        />
        <HomeSearch
          instances={known}
          open={isSearching}
          onClose={() => setIsSearching(false)}
          onPick={(hit) => {
            setIsSearching(false);
            setView({
              instanceId: hit.instanceId,
              botId: hit.botId,
              pane: null,
              isExpanded: false,
              isChatHidden: false,
              entryId: hit.entryId,
            });
          }}
        />
        {switcher.isHeld ? (
          <HomeSwitch
            currentId={view?.instanceId ?? null}
            icons={icons}
            instances={known}
            onBot={openBot}
            onClose={() => switcher.setIsHeld(false)}
            onSpace={switcher.go}
          />
        ) : null}
        {looking ? <SpaceLook looking={looking} /> : null}
      </main>
      {isWelcomeShown ? (
        <WelcomeRoot
          instances={instances}
          onDone={async (bot) => {
            setWelcoming(false);
            await (bot ? openChat(bot) : reload());
          }}
        />
      ) : null}
    </>
  );
}
