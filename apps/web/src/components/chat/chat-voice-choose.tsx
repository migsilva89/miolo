import { Button, Input, ProviderLogo } from '@miolo/ui';
import { HardDrive } from 'lucide-react';
import { useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import { ChatVoiceLocal } from './chat-voice-local';
import styles from './chat-voice.module.css';
import { CHAT_VOICE_KEY_LINKS, CHAT_VOICE_NOTES, chatVoiceConnect, chatVoiceDictationModels, chatVoiceLanguage } from './chat-voice.utils';
import type * as ContractsTypes from '@miolo/contracts';

interface ChatVoiceChooseProps {
  status: ContractsTypes.VoiceStatus;
  title: string;
  onChosen: (status: ContractsTypes.VoiceStatus) => void;
  onCancel?: () => void;
}

export function ChatVoiceChoose({ status, title, onChosen, onCancel }: ChatVoiceChooseProps) {
  const current = status.settings.dictation?.provider;
  const ready = status.providers.find((provider) => provider.state === 'connected');
  const [picked, setPicked] = useState<ContractsTypes.VoiceDictation['provider']>(current ?? ready?.id ?? 'google');
  const [key, setKey] = useState('');
  const [failure, setFailure] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const chosen = status.providers.find((provider) => provider.id === picked);
  const keyFor = chosen !== undefined && chosen.state !== 'connected' ? chosen : undefined;
  const needsKey = keyFor !== undefined;
  const language = status.settings.dictation?.language ?? chatVoiceLanguage();

  const choose = async () => {
    if (picked === 'local') {
      return;
    }

    setIsBusy(true);
    setFailure(null);

    try {
      if (needsKey) {
        const refused = await chatVoiceConnect(picked, key.trim());

        if (refused) {
          setFailure(refused);

          return;
        }
      }

      onChosen(await rpc.voice.choose({ provider: picked, language }));
    } catch {
      setFailure('Miolo could not save this. Try again.');
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className={styles.choose}>
      <div>
        <p className={styles.chooseTitle}>{title}</p>
        <p className={styles.chooseNote}>Your voice becomes text in the writing box. Change it any time in Settings → Voice.</p>
      </div>
      <div className={styles.options}>
        {status.providers.map((provider) => (
          <label className={styles.option} key={provider.id}>
            <input
              checked={provider.id === picked}
              className={styles.radio}
              name="voice-provider"
              type="radio"
              onChange={() => {
                setPicked(provider.id);
                setFailure(null);
              }}
            />
            <span className={styles.logo}><ProviderLogo providerId={provider.id} /></span>
            <span className={styles.optionText}>
              <b>{provider.name}<span className={styles.pill} data-ready={provider.state === 'connected' || undefined}>{provider.state === 'connected' ? 'connected' : 'needs a key'}</span></b>
              <span>{CHAT_VOICE_NOTES[provider.id]}</span>
            </span>
          </label>
        ))}
        <label className={styles.option}>
          <input
            checked={picked === 'local'}
            className={styles.radio}
            name="voice-provider"
            type="radio"
            onChange={() => {
              setPicked('local');
              setFailure(null);
            }}
          />
          <span className={styles.logo}><HardDrive size={15} /></span>
          <span className={styles.optionText}>
            <b>On this computer<span className={styles.pill} data-ready={chatVoiceDictationModels(status.models).some((model) => model.state === 'ready') || undefined}>no key</span></b>
            <span>Free and private. Downloads a model once.</span>
          </span>
        </label>
      </div>
      {picked === 'local' ? (
        <ChatVoiceLocal
          language={language}
          status={status}
          onCancel={onCancel}
          onChosen={onChosen}
        />
      ) : null}
      {keyFor ? (
        <div className={styles.key}>
          <Input
            autoComplete="off"
            label={`${keyFor.name} key`}
            placeholder={`Paste your ${keyFor.name} key`}
            type="password"
            value={key}
            onChange={(event) => setKey(event.target.value)}
          />
          <button
            className={styles.link}
            type="button"
            onClick={() => void rpc.system.openUrl({ url: CHAT_VOICE_KEY_LINKS[keyFor.id].url })}
          >{CHAT_VOICE_KEY_LINKS[keyFor.id].label} ↗</button>
          <p className={styles.chooseNote}>
            The key is checked, then kept on this computer for voice only. It does not add {keyFor.name} to your bots&apos; models.
          </p>
        </div>
      ) : null}
      {failure ? <p className={styles.failure} role="alert">{failure}</p> : null}
      {picked === 'local' ? null : (
        <div className={styles.actions}>
          {onCancel ? (
            <Button
              size="sm"
              variant="ghost"
              onClick={onCancel}
            >Not now</Button>
          ) : null}
          <Button
            disabled={isBusy || (needsKey && key.trim().length < 8)}
            size="sm"
            onClick={() => void choose()}
          >{needsKey ? 'Connect and use' : 'Use this'}</Button>
        </div>
      )}
    </div>
  );
}
