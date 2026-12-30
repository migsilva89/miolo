import { BotFace } from '@miolo/ui';
import { ChevronLeft, Ellipsis } from 'lucide-react';
import { Suspense, useEffect, useState } from 'react';
import { useBotConversationsPickWaiting } from '../../hooks/use-bot-conversations';
import { useInstances } from '../../hooks/use-instances';
import { pageLazy } from '../../services/page/page.utils';
import { rpc } from '../../services/rpc/rpc.client';
import { chatBotMood } from '../chat/chat.utils';
import { spaceAskTarget } from '../space/space.utils';
import { MobileBotSheet } from './mobile-bot-sheet';
import { MobileBots } from './mobile-bots';
import { MobileHome } from './mobile-home';
import { MobileLineNotice } from './mobile-line';
import styles from './mobile-root.module.css';
import { MobileSettings } from './mobile-settings';
import { MobileSpace } from './mobile-space';
import { MobileTabbar } from './mobile-tabbar';
import type { MobileTab } from '../../types/mobile.types';

const ChatRoot = pageLazy(async () => (await import('../chat/chat-root')).ChatRoot);

const SpaceBoard = pageLazy(async () => (await import('../space/space-board')).SpaceBoard);

interface MobileRootOpen {
  kind: 'space' | 'board' | 'chat';
  instanceId: string;
  botId: string | null;
}

export function MobileRoot() {
  const { instances } = useInstances();
  const [isLocked, setIsLocked] = useState(false);
  const openUrl = (url: string) => void window.open(url, '_blank', 'noopener');

  const [open, setOpen] = useState<MobileRootOpen | null>(() => {
    const params = new URLSearchParams(location.search);
    const instanceId = params.get('space');
    const botId = params.get('bot');

    return instanceId ? { kind: botId ? 'chat' : 'space', instanceId, botId } : null;
  });

  const [tab, setTab] = useState<MobileTab>('home');
  const [isSheet, setIsSheet] = useState(false);
  const shown = (instances ?? []).filter((instance) => instance.enabled);
  const pickWaiting = useBotConversationsPickWaiting(shown);
  const instance = open ? shown.find((entry) => entry.id === open.instanceId) : undefined;
  const bot = open?.kind === 'chat' ? instance?.bots.find((entry) => entry.id === open.botId) : undefined;

  useEffect(() => {
    void fetch('/health').then((answer) => setIsLocked(answer.status === 401), () => setIsLocked(true));
  }, []);

  const go = (kind: MobileRootOpen['kind'], instanceId: string, botId: string | null = null) => {
    pickWaiting(instanceId, botId);
    setOpen({
      kind,
      instanceId,
      botId,
    });
  };

  if (isLocked) {
    return (
      <main className={styles.screen}>
        <p className={styles.away}>
          Miolo cannot be reached from this phone. Check that the computer is awake and Tailscale is on in both, or connect this phone again
          in Settings › Phone on the computer.
        </p>
      </main>
    );
  }

  if (!open || !instance) {
    const asking = shown.reduce((count, each) => count + each.bots.filter((one) => one.on && one.asking).length, 0);
    const onChat = (instanceId: string, botId: string) => go('chat', instanceId, botId);

    return (
      <main className={styles.screen}>
        <MobileLineNotice />
        {tab === 'home' ? (
          <MobileHome
            instances={shown}
            onChat={onChat}
            onSpace={(instanceId) => go('space', instanceId)}
          />
        ) : null}
        {tab === 'bots' ? (
          <MobileBots
            instances={shown}
            onChat={onChat}
          />
        ) : null}
        {tab === 'settings' ? <MobileSettings /> : null}
        <MobileTabbar
          asking={asking}
          tab={tab}
          onTab={setTab}
        />
      </main>
    );
  }

  const back = () => (open.kind === 'space' || instance.parts.length === 0 ? setOpen(null) : go('space', instance.id));

  return (
    <main className={styles.screen}>
      <header className={styles.head}>
        <button
          aria-label="Back"
          className={styles.back}
          type="button"
          onClick={back}
        ><ChevronLeft size={18} /></button>
        {bot ? (
          <BotFace
            body={bot.face.body}
            color={bot.face.color}
            mood={chatBotMood(bot)}
            size={24}
          />
        ) : null}
        <span className={styles.title}>{bot ? bot.name : instance.label}</span>
        {bot ? (
          <button
            aria-label={`${bot.name} settings`}
            className={styles.back}
            type="button"
            onClick={() => setIsSheet(true)}
          ><Ellipsis size={18} /></button>
        ) : null}
        {!bot && instance.state.level === 'needs-you' ? <span className={styles.flag}><span className={styles.dot} />Needs you</span> : null}
      </header>
      <MobileLineNotice />
      {bot && isSheet ? (
        <MobileBotSheet
          bot={bot}
          instanceId={instance.id}
          onClose={() => setIsSheet(false)}
        />
      ) : null}
      {bot ? (
        <div className={styles.chat}>
          <Suspense fallback={null}>
            <ChatRoot
              bot={bot}
              instanceId={instance.id}
              onLink={openUrl}
              onThread={(other) => setOpen({ kind: 'chat', ...other })}
            />
          </Suspense>
        </div>
      ) : null}
      {!bot && open.kind === 'board' ? (
        <div className={styles.board}>
          <Suspense fallback={null}>
            <SpaceBoard
              instance={instance}
              onAsk={(text, options) => {
                const own = instance.bots.find((each) => each.on);
                const asked = spaceAskTarget(shown, options?.bot) ?? (own ? { instanceId: instance.id, botId: own.id } : null);

                if (!asked) {
                  return;
                }

                void rpc.bots.send({ ...asked, text }).catch(() => undefined);
                go('chat', asked.instanceId, asked.botId);
              }}
              onLink={openUrl}
            />
          </Suspense>
        </div>
      ) : null}
      {!bot && open.kind === 'space' ? (
        <MobileSpace
          instance={instance}
          onBoard={() => go('board', instance.id)}
          onChat={(botId) => go('chat', instance.id, botId)}
        />
      ) : null}
    </main>
  );
}
