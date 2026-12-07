import { BotFace, COLOR_BY_ID } from '@miolo/ui';
import { ChevronRight } from 'lucide-react';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import { ChatTalkNoteHead } from './chat-talk-note';
import styles from './chat-talk.module.css';
import { ChatThreadMenu } from './chat-thread-menu';
import type { BotSummary, BotTalk, BotTalkTarget } from '@miolo/contracts';
import type { CSSProperties } from 'react';

interface ChatTalkProps {
  other: BotSummary | undefined;
  otherName: string;
  isAsked: boolean;
  isRead?: boolean;
  selfName: string;
  target: BotTalkTarget | null;
  thread: { id: number; name: string } | null;
  note?: { self: BotSummary | undefined; asked: string; isAnswered: boolean; at: number };
  live?: { id: string; state: BotTalk['state']; onSeen: (id: string, isSeen: boolean) => void };
}

export function ChatTalk({ other, otherName, isAsked, isRead = false, selfName, target, thread, note, live }: ChatTalkProps) {
  const box = useRef<HTMLDivElement>(null);
  const liveId = live?.id;

  const talkSeen = useEffectEvent((id: string, isSeen: boolean) => live?.onSeen(id, isSeen));

  useEffect(() => {
    const element = box.current;

    if (!element || liveId === undefined) {
      return undefined;
    }

    const observer = new IntersectionObserver((entries) => talkSeen(liveId, entries.every((entry) => entry.isIntersecting)));

    observer.observe(element);

    return () => {
      observer.disconnect();
      talkSeen(liveId, true);
    };
  }, [liveId]);

  const [lines, setLines] = useState<{ who: string; text: string }[] | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [renamed, setRenamed] = useState<string | null>(null);
  const receiver = isAsked ? selfName : otherName;
  const asker = isAsked ? otherName : selfName;
  const sender = isRead ? 'You' : asker;
  const conversationId = target?.conversationId;

  const ref = thread && target && conversationId !== undefined ? {
    instanceId: target.instanceId,
    botId: target.botId,
    conversationId,
    botName: receiver,
    name: renamed ?? thread.name,
  } : null;

  const renameSave = () => {
    const name = editing?.trim() ?? '';

    setEditing(null);

    if (ref && name !== '' && name !== ref.name) {
      setRenamed(name);
      void rpc.bots.renameThread({
        instanceId: ref.instanceId,
        botId: ref.botId,
        conversationId: ref.conversationId,
        name,
      }).catch(() => setRenamed(null));
    }
  };

  const toggle = async () => {
    setIsOpen(!isOpen);

    if (isOpen || lines) {
      return;
    }

    if (!target) {
      setFailure('No thread yet. Talks from before threads are in All conversations, under With other bots.');

      return;
    }

    try {
      const chat = await rpc.bots.talk(target);

      setLines(chat.messages.map((message) => ({
        who: message.role === 'user' ? (message.from ?? sender) : receiver,
        text: message.parts.flatMap((part) => (part.type === 'text' ? [part.text] : [])).join('\n\n'),
      })).filter((line) => line.text.trim() !== ''));
    } catch {
      setFailure('This conversation is no longer there.');
    }
  };

  // SAFETY: React passes the custom property --talk through style; CSSProperties only lacks its name.
  const style = { '--talk': other ? COLOR_BY_ID.get(other.face.color)?.hex : undefined } as CSSProperties;

  return (
    <div
      className={styles.talk}
      data-note={note ? true : undefined}
      data-open={isOpen || undefined}
      data-talk={live?.id}
      ref={box}
      style={style}
      onContextMenu={(event) => {
        if (!ref) {
          return;
        }

        event.preventDefault();
        setMenu({ x: event.clientX, y: event.clientY });
      }}
    >
      <button
        aria-expanded={isOpen}
        className={styles.head}
        type="button"
        onClick={() => void toggle()}
      >
        <ChevronRight
          aria-hidden
          className={styles.icon}
          size={13}
        />
        {note ? (
          <ChatTalkNoteHead
            asked={note.asked}
            at={note.at}
            isAnswered={note.isAnswered}
            other={other}
            otherName={otherName}
            self={note.self}
            selfName={selfName}
          />
        ) : (
          <>
            {other ? (
              <BotFace
                body={other.face.body}
                color={other.face.color}
                mood="resting"
                size={18}
              />
            ) : null}
            {isAsked ? <span><strong>{otherName}</strong> asked you something</span> : <span>{isRead ? 'Read' : 'Asked'} <strong>{otherName}</strong></span>}
            {live?.state === 'waiting' ? <span className={styles.waiting}>waiting its turn</span> : null}
          </>
        )}
        {editing === null ? <span className={styles.tag}>{ref ? `${ref.name} · t-${ref.conversationId}` : 'private · read only'}</span> : null}
      </button>
      {editing === null ? null : (
        <input
          data-keeps-escape
          data-menu-focus
          aria-label="Thread name"
          className={styles.rename}
          maxLength={80}
          value={editing}
          onBlur={renameSave}
          onChange={(event) => setEditing(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              renameSave();
            } else if (event.key === 'Escape') {
              event.stopPropagation();
              setEditing(null);
            }
          }}
        />
      )}
      {menu && ref ? (
        <ChatThreadMenu
          at={menu}
          thread={ref}
          onClose={() => setMenu(null)}
          onRename={() => setEditing(ref.name)}
        />
      ) : null}
      {isOpen ? (
        <div className={styles.body}>
          {failure ? <p>{failure}</p> : null}
          {!failure && !lines ? <p>Loading…</p> : null}
          {lines?.map((line, index) => (
            // oxlint-disable-next-line react/no-array-index-key -- the lines of a finished read never reorder.
            <p className={styles.line} key={index}><b>{line.who}:</b> {line.text}</p>
          ))}
        </div>
      ) : null}
    </div>
  );
}
