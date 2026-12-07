import { COLOR_BY_ID } from '@miolo/ui';
import { ArrowUpRight, Maximize2, Minimize2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import { ChatCopyId } from '../chat/chat-copy-id';
import styles from './home-talks.module.css';
import { HOME_TALK } from './home.constants';
import type { BotSummary, BotTalk } from '@miolo/contracts';
import type { CSSProperties } from 'react';

interface HomeTalkChatProps {
  talk: BotTalk;
  from: BotSummary | undefined;
  to: BotSummary | undefined;
  at: { x: number; y: number };
  onOpen: () => void;
  onClose: () => void;
}

export function HomeTalkChat({ talk, from, to, at, onOpen, onClose }: HomeTalkChatProps) {
  const [lines, setLines] = useState<{ side: 'from' | 'to'; text: string }[] | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [isBig, setIsBig] = useState(false);
  const [isStopping, setIsStopping] = useState(false);
  const body = useRef<HTMLDivElement>(null);
  const isPinned = useRef(true);
  const fromColour = from ? COLOR_BY_ID.get(from.face.color)?.hex : undefined;
  const toColour = to ? COLOR_BY_ID.get(to.face.color)?.hex : undefined;

  useEffect(() => {
    let alive = true;

    const talkRead = () => rpc.bots.talk({
      instanceId: talk.to.instanceId,
      botId: talk.to.botId,
      conversationId: talk.conversationId,
    }).then((chat) => {
      if (alive) {
        setLines(chat.messages.map((message) => ({
          side: message.role === 'user' ? 'from' as const : 'to' as const,
          text: message.parts.flatMap((part) => (part.type === 'text' ? [part.text] : [])).join('\n\n'),
        })).filter((line) => line.text.trim() !== ''));
      }
    }, () => setFailure('This conversation is no longer there.'));

    void talkRead();

    const timer = talk.state !== 'done' && talk.state !== 'failed' ? setInterval(() => void talkRead(), HOME_TALK.readEveryMs) : undefined;

    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [talk.to.instanceId, talk.to.botId, talk.conversationId, talk.state]);

  useEffect(() => {
    if (isPinned.current) {
      body.current?.scrollTo({ top: body.current.scrollHeight });
    }
  }, [lines]);

  const colourOf = (side: 'from' | 'to') => (side === 'from' ? fromColour : toColour);

  const talkStop = () => {
    setIsStopping(true);
    void rpc.bots.talkStop({ deliveryId: talk.deliveryId }).catch(() => {
      setIsStopping(false);
      setFailure('This talk could not be stopped.');
    });
  };

  return (
    <section
      aria-label={`${talk.from.name} and ${talk.to.name}`}
      className={styles.chat}
      data-big={isBig || undefined}
      style={isBig ? undefined : { left: Math.min(innerWidth - 356, Math.max(16, at.x - 170)), top: Math.min(innerHeight - 376, at.y + 28) }}
    >
      <div className={styles.chatHead}>
        <span className={styles.dot} style={{ background: fromColour }} />
        <span className={styles.chatTitle}>{talk.from.name} · {talk.to.name}</span>
        {talk.threadName === null ? null : <ChatCopyId text={`${talk.to.name}/t-${talk.conversationId}`} />}
        <span className={styles.dot} style={{ background: toColour }} />
        {talk.state === 'answering' || talk.state === 'waiting' ? (
          <button
            className={styles.chatStop}
            disabled={isStopping}
            type="button"
            onClick={talkStop}
          >{isStopping ? 'Stopping…' : 'Stop'}</button>
        ) : null}
        <button
          aria-label="Open in chat"
          className={talk.state === 'answering' || talk.state === 'waiting' ? undefined : styles.chatOpen}
          title="Open in chat"
          type="button"
          onClick={onOpen}
        ><ArrowUpRight size={14} /></button>
        <button
          aria-label={isBig ? 'Make smaller' : 'Make bigger'}
          type="button"
          onClick={() => setIsBig(!isBig)}
        >{isBig ? <Minimize2 size={13} /> : <Maximize2 size={13} />}</button>
        <button
          aria-label="Close"
          type="button"
          onClick={onClose}
        ><X size={13} /></button>
      </div>
      <div
        className={styles.chatBody}
        ref={body}
        onScroll={(event) => {
          const { scrollHeight, scrollTop, clientHeight } = event.currentTarget;

          isPinned.current = scrollHeight - scrollTop - clientHeight < HOME_TALK.pinPx;
        }}
      >
        <p className={styles.note}>{talk.threadName === null ? 'Their private chat' : `${talk.threadName} · t-${talk.conversationId}`} · read only</p>
        {failure ? <p className={styles.note}>{failure}</p> : null}
        {!failure && !lines ? <p className={styles.note}>Loading…</p> : null}
        {lines?.map((line, index) => (
          <p
            className={styles.line}
            data-side={line.side}
            // oxlint-disable-next-line react/no-array-index-key -- the lines of one read never reorder.
            key={index}
            // SAFETY: React passes the custom property --talk through style; CSSProperties only lacks its name.
            style={{ '--talk': colourOf(line.side) } as CSSProperties}
          ><b>{line.side === 'from' ? talk.from.name : talk.to.name}</b>{line.text}</p>
        ))}
      </div>
    </section>
  );
}
