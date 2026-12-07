import { VOICE_KEY } from '@miolo/contracts';
import { Popover, PopoverAnchor, PopoverContent, Tooltip } from '@miolo/ui';
import { LoaderCircle, Mic, Square } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useVoiceDictation } from '../../hooks/use-voice-dictation';
import { rpc } from '../../services/rpc/rpc.client';
import { ChatVoiceChoose } from './chat-voice-choose';
import styles from './chat-voice.module.css';
import { chatVoiceClock, chatVoiceInsert, chatVoiceKeyLabel, chatVoiceKeyOf } from './chat-voice.utils';
import type { VoiceStatus } from '@miolo/contracts';

const CHAT_VOICE_TAP_MS = 300;

const CHAT_VOICE_BARS = [0.5, 0.8, 1, 0.7, 0.9, 0.6];

interface ChatVoiceProps {
  isOff: boolean;
  isCompact: boolean;
  field: React.RefObject<HTMLTextAreaElement | null>;
  onDraft: (value: string) => void;
  onFailure: (reason: string | null) => void;
}

export function ChatVoice({ isOff, isCompact, field, onDraft, onFailure }: ChatVoiceProps) {
  const onText = (text: string) => {
    const node = field.current;

    if (!node) {
      return;
    }

    const { value, caret } = chatVoiceInsert(node, text);

    onDraft(value);
    requestAnimationFrame(() => {
      node.focus();
      node.setSelectionRange(caret, caret);
    });
  };

  const [choosing, setChoosing] = useState<VoiceStatus | null>(null);
  const [known, setKnown] = useState<VoiceStatus | null>(null);
  const key = known?.settings.key ?? VOICE_KEY;
  const { phase, level, seconds, start, stop, warm } = useVoiceDictation({ onText, onFailure });
  const heldAt = useRef<number | null>(null);
  const isRecording = phase === 'recording' || phase === 'starting';

  const begin = async () => {
    onFailure(null);

    if (known?.settings.dictation) {
      void start();
      void rpc.voice.status().then(setKnown, () => undefined);

      return true;
    }

    const status = await rpc.voice.status().catch(() => null);

    if (!status) {
      onFailure('Miolo could not reach its service. Try again.');

      return false;
    }

    setKnown(status);

    if (!status.settings.dictation) {
      setChoosing(status);

      return false;
    }

    await start();

    return true;
  };

  const press = () => {
    if (isRecording) {
      stop();
    } else if (phase === 'idle') {
      void begin();
    }
  };

  const keys = useRef({
    stop,
    begin,
    warm,
    isRecording,
    isChosen: false,
  });

  useEffect(() => {
    keys.current = {
      stop,
      begin,
      warm,
      isRecording,
      isChosen: Boolean(known?.settings.dictation),
    };
  });

  useEffect(() => {
    void rpc.voice.status().then(setKnown, () => undefined);
  }, []);

  useEffect(() => {
    if (isOff || isCompact) {
      return undefined;
    }

    const main = key.split('+').at(-1);

    const chatVoiceIsMine = () => {
      const active = document.activeElement;

      return active === field.current || active === document.body || active === null;
    };

    const chatVoiceDown = (event: KeyboardEvent) => {
      const held = event.key === 'Control' ? 'Ctrl' : event.key;
      const isWarmKey = held !== 'Shift' && key.split('+').slice(0, -1).includes(held);

      if (isWarmKey && !event.repeat && keys.current.isChosen && chatVoiceIsMine()) {
        keys.current.warm();
      }

      if (event.repeat || chatVoiceKeyOf(event) !== key || !chatVoiceIsMine()) {
        return;
      }

      event.preventDefault();

      if (keys.current.isRecording) {
        heldAt.current = null;
        keys.current.stop();

        return;
      }

      heldAt.current = Date.now();
      void keys.current.begin();
    };

    const chatVoiceUp = (event: KeyboardEvent) => {
      const isModifier = ['Control', 'Alt', 'Shift', 'Meta'].includes(event.key);

      if ((event.code !== main && !isModifier) || heldAt.current === null) {
        return;
      }

      const isTap = Date.now() - heldAt.current < CHAT_VOICE_TAP_MS;

      heldAt.current = null;

      if (!isTap) {
        keys.current.stop();
      }
    };

    window.addEventListener('keydown', chatVoiceDown);
    window.addEventListener('keyup', chatVoiceUp);

    return () => {
      window.removeEventListener('keydown', chatVoiceDown);
      window.removeEventListener('keyup', chatVoiceUp);
    };
  }, [isOff, isCompact, field, key]);

  const hint = isRecording ? `Stop and write it (${chatVoiceKeyLabel(key)})` : `Dictate (hold ${chatVoiceKeyLabel(key)})`;

  return (
    <Popover open={choosing !== null} onOpenChange={(isOpen) => !isOpen && setChoosing(null)}>
      <span className={styles.voice} data-recording={isRecording || undefined}>
        {isRecording ? (
          <span aria-live="polite" className={styles.live}>
            <span aria-hidden="true" className={styles.wave}>
              {CHAT_VOICE_BARS.map((bar, index) => (
                <i key={index} style={{ height: `${Math.max(3, Math.round(level * bar * 18))}px` }} />
              ))}
            </span>
            <span className={styles.clock}>{chatVoiceClock(seconds)}</span>
          </span>
        ) : null}
        <PopoverAnchor asChild>
          <span>
            <Tooltip content={phase === 'transcribing' ? 'Writing what you said…' : hint} side="top">
              <button
                aria-label={isRecording ? 'Stop dictating' : 'Dictate'}
                className={styles.mic}
                data-phase={phase}
                disabled={isOff || phase === 'transcribing'}
                type="button"
                onClick={press}
                onPointerEnter={() => {
                  if (known?.settings.dictation) {
                    warm();
                  }
                }}
              >
                {phase === 'transcribing' ? <LoaderCircle className={styles.spin} size={16} /> : null}
                {isRecording ? <Square fill="currentColor" size={11} /> : null}
                {phase === 'idle' ? <Mic size={16} /> : null}
              </button>
            </Tooltip>
          </span>
        </PopoverAnchor>
      </span>
      <PopoverContent
        align="end"
        aria-label="How to dictate"
        className={styles.popover}
        side="top"
      >
        {choosing ? (
          <ChatVoiceChoose
            status={choosing}
            title="How do you want to dictate?"
            onCancel={() => setChoosing(null)}
            onChosen={(status) => {
              setKnown(status);
              setChoosing(null);
              field.current?.focus();
              void start();
            }}
          />
        ) : null}
      </PopoverContent>
    </Popover>
  );
}
