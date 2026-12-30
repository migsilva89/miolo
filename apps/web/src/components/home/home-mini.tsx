import { BotFace, Popover, PopoverAnchor, PopoverContent, Tooltip } from '@miolo/ui';
import { Maximize2, Pin, PinOff, X } from 'lucide-react';
import { useState } from 'react';
import { useMiniSize } from '../../hooks/use-mini-size';
import { ChatModel } from '../chat/chat-model';
import { ChatRoot } from '../chat/chat-root';
import { chatBotMood, chatEscape } from '../chat/chat.utils';
import styles from './home-mini.module.css';
import type { ArtifactSummary, BotSummary } from '@miolo/contracts';
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react';

interface HomeMiniProps {
  instanceId: string;
  bot: BotSummary;
  anchor: HTMLElement;
  side?: 'top' | 'bottom' | 'left' | 'right';
  isFixed?: boolean;
  isPinned?: boolean;
  className?: string;
  onPin?: () => void;
  onOpen: () => void;
  onArtifact: (artifact: ArtifactSummary) => void;
  onLink: (url: string) => void;
  onThread: (other: { instanceId: string; botId: string }) => void;
  onClose: () => void;
}

export function HomeMini({ instanceId, bot, anchor, side = 'bottom', isFixed = false, isPinned = false, className = '', onPin, onOpen, onArtifact, onLink, onThread, onClose }: HomeMiniProps) {
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const { size, onGripDown } = useMiniSize((dx) => setOffset((current) => ({ x: current.x + dx, y: current.y })));

  const grab = (event: ReactPointerEvent<HTMLElement>) => {
    if (event.button !== 0 || (event.target instanceof Element && event.target.closest('button'))) {
      return;
    }

    event.preventDefault();

    const start = { x: event.clientX - offset.x, y: event.clientY - offset.y };

    const homeMiniMove = (move: PointerEvent) => setOffset({ x: move.clientX - start.x, y: move.clientY - start.y });

    const homeMiniDrop = () => {
      removeEventListener('pointermove', homeMiniMove);
      removeEventListener('pointerup', homeMiniDrop);
    };

    addEventListener('pointermove', homeMiniMove);
    addEventListener('pointerup', homeMiniDrop);
  };

  return (
    <Popover
      open
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
    >
      <PopoverAnchor virtualRef={{ current: anchor }} />
      <PopoverContent
        align="center"
        aria-label={`Chat with ${bot.name}`}
        className={`${styles.mini} ${className}`}
        collisionPadding={8}
        side={side}
        sideOffset={12}
        // SAFETY: React passes the custom properties --mini-w and --mini-h through style; CSSProperties only lacks their names.
        style={{ translate: `${offset.x}px ${offset.y}px`, '--mini-w': `${size.width}px`, '--mini-h': `${size.height}px` } as CSSProperties}
        onEscapeKeyDown={chatEscape}
        onInteractOutside={(event) => {
          if (event.target instanceof Node && anchor.contains(event.target)) {
            event.preventDefault();
          }
        }}
        onOpenAutoFocus={(event) => {
          const content = event.currentTarget;
          const field = content instanceof HTMLElement ? content.querySelector<HTMLTextAreaElement>('textarea[aria-label="Message"]') : null;

          if (field) {
            event.preventDefault();
            field.focus();
          }
        }}
      >
        <div
          className={styles.head}
          data-fixed={isFixed || undefined}
          onPointerDown={isFixed ? undefined : grab}
        >
          <BotFace
            body={bot.face.body}
            color={bot.face.color}
            mood={chatBotMood(bot)}
            size={20}
          />
          <span className={styles.name}>{bot.name}</span>
          <ChatModel bot={bot} instanceId={instanceId} />
          {onPin ? (
            <Tooltip content={isPinned ? 'Let it close' : 'Keep it open'} side="bottom">
              <button
                aria-label={isPinned ? 'Let it close' : 'Keep it open'}
                aria-pressed={isPinned}
                className={styles.icon}
                type="button"
                onClick={onPin}
              >{isPinned ? <PinOff size={14} /> : <Pin size={14} />}</button>
            </Tooltip>
          ) : null}
          <Tooltip content="Open the window" side="bottom">
            <button
              aria-label="Open the window"
              className={styles.icon}
              type="button"
              onClick={onOpen}
            ><Maximize2 size={14} /></button>
          </Tooltip>
          <Tooltip content="Close" side="bottom">
            <button
              aria-label="Close"
              className={styles.icon}
              type="button"
              onClick={onClose}
            ><X size={15} /></button>
          </Tooltip>
        </div>
        <div className={styles.body}>
          <ChatRoot
            bot={bot}
            instanceId={instanceId}
            limit={6}
            onArtifact={onArtifact}
            onLink={onLink}
            onThread={onThread}
          />
        </div>
        <span
          aria-hidden="true"
          className={styles.grip}
          onPointerDown={onGripDown}
        />
      </PopoverContent>
    </Popover>
  );
}
