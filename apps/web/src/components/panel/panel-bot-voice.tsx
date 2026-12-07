import { VOICE_SPEECH_VOICES } from '@miolo/contracts';
import { LoaderCircle, Square, Volume2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useVoiceSpeak } from '../../hooks/use-voice-speak';
import { rpc } from '../../services/rpc/rpc.client';
import voiceStyles from '../chat/chat-voice.module.css';
import styles from './panel-bot-page.module.css';
import type { BotSettings, VoiceLanguage, VoiceSpeech } from '@miolo/contracts';

const PANEL_BOT_VOICE_SAMPLES = {
  auto: 'Hello! This is how I read my replies.',
  'pt-PT': 'Olá! É assim que leio as minhas respostas.',
  'pt-BR': 'Olá! É assim que eu leio as minhas respostas.',
  en: 'Hello! This is how I read my replies.',
  es: '¡Hola! Así leo mis respuestas.',
  fr: 'Bonjour ! Voici comment je lis mes réponses.',
  de: 'Hallo! So lese ich meine Antworten vor.',
  it: 'Ciao! Ecco come leggo le mie risposte.',
} as const;

interface PanelBotVoiceProps {
  draft: BotSettings;
  onChange: (change: Partial<BotSettings>) => void;
}

export function PanelBotVoice({ draft, onChange }: PanelBotVoiceProps) {
  const [speech, setSpeech] = useState<VoiceSpeech | null>(null);
  const [language, setLanguage] = useState<VoiceLanguage>('auto');
  const { key, phase, failure, speak, stop } = useVoiceSpeak();
  const voices: readonly string[] = speech ? VOICE_SPEECH_VOICES[speech.provider] : [];
  const current = draft.voice.id !== null && voices.includes(draft.voice.id) ? draft.voice.id : voices[0] ?? null;
  const reason = failure?.key.startsWith('sample:') ? failure.reason : null;

  useEffect(() => {
    void rpc.voice.status().then((status) => {
      setSpeech(status.settings.speech ?? null);
      setLanguage(status.settings.dictation?.language ?? 'auto');
    }, () => undefined);
  }, []);

  return (
    <>
      <div className={styles.row}>
        <span className={styles.rowText}>
          <span className={styles.rowTitle}>Voice</span>
          <span className={styles.rowNote}>{speech ? (reason ?? 'Press a voice to hear it.') : 'Choose how replies are read in Settings → Voice first.'}</span>
        </span>
        <span className={`${styles.swatches} ${styles.voices}`}>
          {voices.map((voice) => {
            const sampleKey = `sample:${voice}`;
            const isPlaying = key === sampleKey;

            return (
              <button
                aria-label={`Voice ${voice}`}
                aria-pressed={current === voice}
                className={styles.voiceChip}
                key={voice}
                type="button"
                onClick={() => {
                  onChange({ voice: { ...draft.voice, id: voice } });

                  if (isPlaying) {
                    stop();
                  } else {
                    speak(sampleKey, PANEL_BOT_VOICE_SAMPLES[language], voice);
                  }
                }}
              >
                {isPlaying && phase === 'loading' ? <LoaderCircle className={voiceStyles.spin} size={12} /> : null}
                {isPlaying && phase === 'playing' ? <Square fill="currentColor" size={9} /> : null}
                {isPlaying ? null : <Volume2 size={12} />}
                {voice}
              </button>
            );
          })}
        </span>
      </div>
      <div className={styles.row}>
        <span className={styles.rowText}>
          <span className={styles.rowTitle}>Always speaks</span>
          <span className={styles.rowNote}>Reads each new reply aloud while its chat is open.</span>
        </span>
        <input
          aria-checked={draft.voice.speaks}
          aria-label="Always speaks"
          checked={draft.voice.speaks}
          className={styles.switch}
          disabled={!speech}
          role="switch"
          type="checkbox"
          onChange={(event) => onChange({ voice: { id: current, speaks: event.target.checked } })}
        />
      </div>
    </>
  );
}
