import { VOICE_KEYS_TAKEN, VOICE_LANGUAGE_IDS, VOICE_LANGUAGE_LABELS } from '@miolo/contracts';
import { Button, DropdownMenu, Skeleton } from '@miolo/ui';
import { useEffect, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import { ChatVoiceChoose } from '../chat/chat-voice-choose';
import { chatVoiceKeyLabel, chatVoiceKeyOf, chatVoiceMegabytes } from '../chat/chat-voice.utils';
import styles from '../dialog/dialog.module.css';
import { SettingsVoiceSpeech } from './settings-voice-speech';
import type { VoiceStatus } from '@miolo/contracts';

export function SettingsVoice() {
  const [status, setStatus] = useState<VoiceStatus | null>(null);
  const [isChanging, setIsChanging] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [isRecordingKey, setIsRecordingKey] = useState(false);
  const [keyNote, setKeyNote] = useState<string | null>(null);

  useEffect(() => {
    void rpc.voice.status().then(setStatus, () => setFailure('Miolo could not read the voice settings.'));
  }, []);

  if (!status) {
    return failure ? <p className={styles.error}>{failure}</p> : (
      <Skeleton
        label="Loading"
        lines={3}
      />
    );
  }

  const { dictation } = status.settings;
  const provider = status.providers.find((candidate) => candidate.id === dictation?.provider);
  const local = status.models.find((model) => model.id === dictation?.model);
  const kept = status.models.filter((model) => model.state === 'ready');
  const cloudLabel = provider ? `${provider.name}${provider.state === 'connected' ? '' : ' · needs a key'}` : 'Not chosen yet. The microphone asks the first time.';
  const chosenLabel = dictation?.provider === 'local' ? `On this computer · ${local?.name ?? 'no model'}` : cloudLabel;

  return (
    <>
      <div className={styles.rows}>
        <div className={styles.rowItem}>
          <span className={styles.rowText}>
            Dictate with
            <span>{chosenLabel}</span>
          </span>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setIsChanging(!isChanging)}
          >{isChanging ? 'Close' : 'Change'}</Button>
        </div>
        {isChanging ? (
          <div className={styles.rowItem}>
            <ChatVoiceChoose
              status={status}
              title="Choose how to dictate"
              onChosen={(next) => {
                setStatus(next);
                setIsChanging(false);
              }}
            />
          </div>
        ) : null}
        {kept.map((model) => (
          <div className={styles.rowItem} key={model.id}>
            <span className={styles.rowText}>
              {model.name}
              <span>On this computer · {chatVoiceMegabytes(model.bytes)}{model.id === dictation?.model ? ' · in use' : ''}</span>
            </span>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void rpc.voice.remove({ model: model.id }).then(setStatus, () => setFailure('The model was not deleted.'))}
            >Delete</Button>
          </div>
        ))}
        {dictation ? (
          <div className={styles.rowItem}>
            <span className={styles.rowText}>
              Language
              <span>The language you speak. Where a language has variants, pick yours so the spelling and accent match.</span>
            </span>
            <DropdownMenu
              items={VOICE_LANGUAGE_IDS.map((id) => ({
                label: VOICE_LANGUAGE_LABELS[id],
                onSelect: () => void rpc.voice.choose({ ...dictation, language: id }).then(setStatus, () => setFailure('The language was not saved.')),
              }))}
              label={VOICE_LANGUAGE_LABELS[dictation.language]}
            />
          </div>
        ) : null}
        <SettingsVoiceSpeech
          status={status}
          onFailure={setFailure}
          onStatus={setStatus}
        />
        <div className={styles.rowItem}>
          <span className={styles.rowText}>
            Key to dictate
            <span>{keyNote ?? 'Hold it while you speak, or tap it to start and tap again to stop. Works while Miolo is in front.'}</span>
          </span>
          <Button
            aria-label={isRecordingKey ? 'Press the new keys' : `Key to dictate: ${chatVoiceKeyLabel(status.settings.key)}. Change`}
            size="sm"
            variant="secondary"
            onBlur={() => setIsRecordingKey(false)}
            onClick={() => {
              setIsRecordingKey(true);
              setKeyNote('Press the new keys together, for example ⌥ and Space. Esc cancels.');
            }}
            onKeyDown={(event) => {
              if (!isRecordingKey) {
                return;
              }

              event.preventDefault();

              if (event.key === 'Escape') {
                setIsRecordingKey(false);
                setKeyNote(null);

                return;
              }

              const key = chatVoiceKeyOf(event);

              if (!key) {
                setKeyNote('Hold at least one of ⌃, ⌥, ⇧ or ⌘ (Ctrl, Alt, Shift or Win) with another key.');

                return;
              }

              if (VOICE_KEYS_TAKEN.some((taken) => taken === key)) {
                setKeyNote(`${chatVoiceKeyLabel(key)} is used by the system (Spotlight or the keyboard language). Choose others.`);

                return;
              }

              setIsRecordingKey(false);
              setKeyNote(null);
              void rpc.voice.key({ key }).then(setStatus, () => setKeyNote('Miolo cannot use these keys. Choose others.'));
            }}
          >{isRecordingKey ? 'Press the keys…' : chatVoiceKeyLabel(status.settings.key)}</Button>
        </div>
      </div>
      {failure ? <p className={styles.error}>{failure}</p> : null}
    </>
  );
}
