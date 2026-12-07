import { VOICE_SPEEDS } from '@miolo/contracts';
import { Button, DropdownMenu } from '@miolo/ui';
import { useEffect, useRef } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import { chatVoiceMegabytes } from '../chat/chat-voice.utils';
import styles from '../dialog/dialog.module.css';
import type { VoiceSpeech, VoiceStatus } from '@miolo/contracts';

const SETTINGS_VOICE_POLL_MS = 1000;

const SETTINGS_VOICE_SPEAKERS = [
  { id: 'google', label: 'Gemini', note: 'Natural voices that follow the language you choose, accent included. Needs a Gemini key.' },
  { id: 'openai', label: 'OpenAI', note: 'Many languages. Needs an OpenAI key.' },
  { id: 'local', label: 'On this computer', note: 'Supertonic, free and private. In some languages the accent may sound foreign.' },
] as const;

interface SettingsVoiceSpeechProps {
  status: VoiceStatus;
  onStatus: (status: VoiceStatus) => void;
  onFailure: (reason: string) => void;
}

export function SettingsVoiceSpeech({ status, onStatus, onFailure }: SettingsVoiceSpeechProps) {
  const { speech } = status.settings;
  const chosen = SETTINGS_VOICE_SPEAKERS.find((speaker) => speaker.id === speech?.provider);
  const local = status.models.find((model) => model.id === 'supertonic');
  const provider = status.providers.find((candidate) => candidate.id === speech?.provider);
  const isDownloading = local?.state === 'downloading';
  const onPoll = useRef(onStatus);

  useEffect(() => {
    onPoll.current = onStatus;
  });

  useEffect(() => {
    if (!isDownloading) {
      return undefined;
    }

    const settingsVoicePoll = async () => {
      const next = await rpc.voice.status().catch(() => null);

      if (next) {
        onPoll.current(next);
      }
    };

    const timer = setInterval(() => void settingsVoicePoll(), SETTINGS_VOICE_POLL_MS);

    return () => clearInterval(timer);
  }, [isDownloading]);

  const save = (next: VoiceSpeech) => void rpc.voice.speech(next).then(onStatus, () => onFailure('The voice was not saved.'));
  const keyNote = provider && provider.state !== 'connected' ? ' It needs a key: add one with Change, under Dictate with.' : '';

  return (
    <>
      <div className={styles.rowItem}>
        <span className={styles.rowText}>
          Read replies with
          <span>{chosen ? `${chosen.note}${keyNote}` : 'Not chosen yet. Each bot picks its own voice in its Look.'}</span>
        </span>
        <DropdownMenu
          items={SETTINGS_VOICE_SPEAKERS.map((speaker) => ({
            label: speaker.label,
            onSelect: () => save({ provider: speaker.id, speed: speech?.speed ?? 1 }),
          }))}
          label={chosen?.label ?? 'Choose'}
        />
      </div>
      {speech?.provider === 'local' && local && local.state !== 'ready' ? (
        <div className={styles.rowItem}>
          <span className={styles.rowText}>
            Voice on this computer
            <span>{isDownloading ? `Downloading… ${chatVoiceMegabytes(local.done)} of ${chatVoiceMegabytes(local.bytes)}` : local.reason ?? `Supertonic, ${chatVoiceMegabytes(local.bytes)}, downloaded once.`}</span>
          </span>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => void (isDownloading ? rpc.voice.remove({ model: 'supertonic' }) : rpc.voice.download({ model: 'supertonic' })).then(onStatus)}
          >{isDownloading ? 'Stop' : 'Download'}</Button>
        </div>
      ) : null}
      {speech ? (
        <div className={styles.rowItem}>
          <span className={styles.rowText}>
            Reading speed
            <span>How fast replies are read.</span>
          </span>
          <DropdownMenu
            items={VOICE_SPEEDS.map((speed) => ({
              label: `${speed}×`,
              onSelect: () => save({ ...speech, speed }),
            }))}
            label={`${speech.speed}×`}
          />
        </div>
      ) : null}
    </>
  );
}
