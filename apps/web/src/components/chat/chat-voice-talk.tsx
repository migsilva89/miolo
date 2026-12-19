import { Tooltip } from '@miolo/ui';
import { AudioLines, Mic, MicOff, Square, X } from 'lucide-react';
import styles from './chat-voice-talk.module.css';
import type * as ChatTypes from '../../types/chat.types';

const CHAT_VOICE_TALK_BARS = [0.5, 0.8, 1, 0.7, 0.9, 0.6];

const CHAT_VOICE_TALK_LABELS = {
  off: '',
  preparing: 'Preparing',
  listening: 'Listening',
  hearing: 'Hearing you',
  thinking: 'Thinking',
  speaking: 'Speaking',
  failed: 'Talk stopped',
} as const satisfies Record<ChatTypes.ChatVoiceTalkPhase, string>;

interface ChatVoiceTalkRowProps {
  isCompact: boolean;
  isOff: boolean;
  isStop: boolean;
  send: React.ReactNode;
  talk: ChatTypes.ChatVoiceTalk;
  children: React.ReactNode;
}

export function ChatVoiceTalkRow({ isCompact, isOff, isStop, send, talk, children }: ChatVoiceTalkRowProps) {
  if (talk.phase !== 'off') {
    return (
      <>
        <ChatVoiceTalkBar talk={talk} />
        {isStop ? send : null}
      </>
    );
  }

  return (
    <>
      {children}
      {isCompact || matchMedia('(pointer: coarse)').matches ? null : <ChatVoiceTalkButton isOff={isOff} talk={talk} />}
      {send}
    </>
  );
}

interface ChatVoiceTalkButtonProps {
  isOff: boolean;
  talk: ChatTypes.ChatVoiceTalk;
}

function ChatVoiceTalkButton({ isOff, talk }: ChatVoiceTalkButtonProps) {
  return (
    <Tooltip content="Talk: speak and hear the replies" side="top">
      <button
        aria-label="Talk"
        className={styles.talk}
        disabled={isOff}
        type="button"
        onClick={talk.start}
      ><AudioLines size={16} /></button>
    </Tooltip>
  );
}

interface ChatVoiceTalkBarProps {
  talk: ChatTypes.ChatVoiceTalk;
}

function ChatVoiceTalkBar({ talk }: ChatVoiceTalkBarProps) {
  const { phase, reason, progress, level, isMuted } = talk;
  const isFailed = phase === 'failed';
  const percent = progress === null ? null : Math.round(progress * 100);

  return (
    <fieldset
      aria-label="Talk"
      className={styles.bar}
      data-phase={phase}
    >
      <span aria-hidden="true" className={styles.wave}>
        {CHAT_VOICE_TALK_BARS.map((bar, index) => (
          <i key={index} style={{ height: `${Math.max(3, Math.round((isMuted ? 0 : level) * bar * 18))}px` }} />
        ))}
      </span>
      <span aria-live="polite" className={styles.state}>
        <b>{isMuted && !isFailed ? 'Muted' : CHAT_VOICE_TALK_LABELS[phase]}{percent === null ? '' : ` · ${percent}%`}</b>
        {reason ? <span className={styles.reason} data-failed={isFailed || undefined}>{reason}</span> : null}
      </span>
      {phase === 'speaking' ? (
        <Tooltip content="Stop reading, then speak (Space)" side="top">
          <button
            aria-label="Stop reading"
            className={styles.icon}
            type="button"
            onClick={talk.hush}
          ><Square size={14} /></button>
        </Tooltip>
      ) : null}
      {isFailed ? (
        <button
          className={styles.action}
          type="button"
          onClick={talk.start}
        >Try again</button>
      ) : (
        <Tooltip content={isMuted ? 'Unmute' : 'Mute'} side="top">
          <button
            aria-label={isMuted ? 'Unmute' : 'Mute'}
            aria-pressed={isMuted}
            className={styles.icon}
            disabled={phase === 'preparing'}
            type="button"
            onClick={() => talk.mute(!isMuted)}
          >{isMuted ? <MicOff size={16} /> : <Mic size={16} />}</button>
        </Tooltip>
      )}
      <Tooltip content={isFailed ? 'Close' : 'End (Esc)'} side="top">
        <button
          aria-label={isFailed ? 'Close' : 'End'}
          className={styles.end}
          type="button"
          onClick={talk.end}
        >{isFailed ? <X size={16} /> : 'End'}</button>
      </Tooltip>
    </fieldset>
  );
}
