import { Button } from '@miolo/ui';
import { useEffect, useRef, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import styles from './chat-voice.module.css';
import { chatVoiceMegabytes } from './chat-voice.utils';
import type * as ContractsTypes from '@miolo/contracts';

const CHAT_VOICE_LOCAL_POLL_MS = 1000;

const CHAT_VOICE_LOCAL_NOTES = {
  'parakeet-v3': 'Fast. 25 European languages, including English.',
  'whisper-turbo': 'Slower and larger. Almost every language.',
} as const;

interface ChatVoiceLocalProps {
  status: ContractsTypes.VoiceStatus;
  language: ContractsTypes.VoiceLanguage;
  onChosen: (status: ContractsTypes.VoiceStatus) => void;
  onCancel?: () => void;
}

export function ChatVoiceLocal({ status, language, onChosen, onCancel }: ChatVoiceLocalProps) {
  const [live, setLive] = useState(status);
  const models = live.models.filter((model): model is ContractsTypes.VoiceModelState & { id: ContractsTypes.VoiceDictationModel } => model.id !== 'supertonic');
  const ready = models.find((model) => model.state === 'ready');
  const [picked, setPicked] = useState<ContractsTypes.VoiceDictationModel>(status.settings.dictation?.model ?? ready?.id ?? 'parakeet-v3');
  const [isWaiting, setIsWaiting] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const model = models.find((candidate) => candidate.id === picked);
  const isDownloading = models.some((candidate) => candidate.state === 'downloading');

  const choose = async () => {
    setFailure(null);

    try {
      onChosen(await rpc.voice.choose({
        provider: 'local',
        model: picked,
        language,
      }));
    } catch {
      setFailure('Miolo could not save this. Try again.');
    }
  };

  const settle = (next: ContractsTypes.VoiceStatus) => {
    setLive(next);

    const state = next.models.find((candidate) => candidate.id === picked)?.state;

    if (!isWaiting || state === 'downloading') {
      return;
    }

    setIsWaiting(false);

    if (state === 'ready') {
      void choose();
    }
  };

  const onPoll = useRef(settle);

  useEffect(() => {
    onPoll.current = settle;
  });

  useEffect(() => {
    if (!isDownloading) {
      return undefined;
    }

    const chatVoiceLocalPoll = async () => {
      const next = await rpc.voice.status().catch(() => null);

      if (next) {
        onPoll.current(next);
      }
    };

    const timer = setInterval(() => void chatVoiceLocalPoll(), CHAT_VOICE_LOCAL_POLL_MS);

    return () => clearInterval(timer);
  }, [isDownloading]);

  return (
    <div className={styles.key}>
      <div className={styles.models}>
        {models.map((candidate) => (
          <label className={styles.option} key={candidate.id}>
            <input
              aria-label={candidate.name}
              checked={candidate.id === picked}
              className={styles.radio}
              name="voice-model"
              type="radio"
              onChange={() => setPicked(candidate.id)}
            />
            <span className={styles.optionText}>
              <b>
                {candidate.name}
                <span className={styles.pill} data-ready={candidate.state === 'ready' || undefined}>
                  {candidate.state === 'ready' ? 'on this computer' : chatVoiceMegabytes(candidate.bytes)}
                </span>
              </b>
              <span>{CHAT_VOICE_LOCAL_NOTES[candidate.id]}</span>
            </span>
          </label>
        ))}
      </div>
      {model?.state === 'downloading' ? (
        <div className={styles.progress}>
          <p className={styles.chooseNote}>
            Downloading {model.name}… {chatVoiceMegabytes(model.done)} of {chatVoiceMegabytes(model.bytes)}. You can keep typing meanwhile.
          </p>
          <div className={styles.bar}><i style={{ width: `${Math.round((model.done / model.bytes) * 100)}%` }} /></div>
        </div>
      ) : null}
      {model?.state === 'failed' || failure ? <p className={styles.failure} role="alert">{failure ?? model?.reason}</p> : null}
      <p className={styles.chooseNote}>Free and private: your voice never leaves this computer. The model is downloaded once.</p>
      <div className={styles.actions}>
        {onCancel ? (
          <Button
            size="sm"
            variant="ghost"
            onClick={onCancel}
          >Not now</Button>
        ) : null}
        {model?.state === 'downloading' ? (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => void rpc.voice.remove({ model: picked }).then(setLive)}
          >Stop download</Button>
        ) : (
          <Button
            disabled={isDownloading}
            size="sm"
            onClick={() => {
              if (model?.state === 'ready') {
                void choose();

                return;
              }

              setIsWaiting(true);
              void rpc.voice.download({ model: picked }).then(setLive, () => setFailure('The download could not start. Try again.'));
            }}
          >{model?.state === 'ready' ? 'Use this' : 'Download and use'}</Button>
        )}
      </div>
    </div>
  );
}
