import { botSecretRule } from '@miolo/contracts';
import { Button } from '@miolo/ui';
import { useState } from 'react';
import panel from '../panel/panel-chat.module.css';
import { chatSecretMask, chatSecretName } from './chat-secret.utils';
import styles from './chat.module.css';
import type { ChatSecretSave } from '../../types/chat.types';

interface ChatSecretProps {
  text: string;
  secrets: string[];
  onSave: (secret: ChatSecretSave) => Promise<boolean>;
  onDone: (names: Map<string, string> | null) => void;
}

export function ChatSecret({ text, secrets, onSave, onDone }: ChatSecretProps) {
  const [names, setNames] = useState(() => new Map<string, string>());
  const current = secrets.find((secret) => !names.has(secret)) ?? secrets[0];
  const [name, setName] = useState(() => chatSecretName(text, current));
  const [hosts, setHosts] = useState('');
  const [failure, setFailure] = useState<string | null>(null);

  const rule = botSecretRule.safeParse({
    name: name.trim(),
    hosts: hosts.split(/[\s,]+/u).filter(Boolean),
  });

  const save = async (scope: ChatSecretSave['scope']) => {
    if (!rule.success) {
      setFailure('Write a name in capitals, like WEATHER_KEY, and at least one site, like api.weather.com.');

      return;
    }

    if (!await onSave({
      ...rule.data,
      value: current,
      scope,
    })) {
      setFailure('The key was not saved. Try again.');

      return;
    }

    const next = new Map(names).set(current, rule.data.name);
    const following = secrets.find((secret) => !next.has(secret));

    if (!following) {
      onDone(next);

      return;
    }

    setNames(next);
    setName(chatSecretName(text, following));
    setHosts('');
    setFailure(null);
  };

  return (
    <div className={`${panel.question} ${styles.secretCatch}`}>
      <p className={panel.questionText}>
        <strong>{chatSecretMask(current)}</strong> looks like a key. Save it instead of sending it: the bot reads it as ${name.trim() || 'NAME'} and never sees the value.
      </p>
      <div className={styles.secretFields}>
        <input
          aria-label="Key name"
          autoComplete="off"
          className={panel.secret}
          placeholder="WEATHER_KEY"
          value={name}
          onChange={(event) => setName(event.target.value.toUpperCase())}
        />
        <input
          aria-label="Sites it may be sent to"
          autoComplete="off"
          className={panel.secret}
          placeholder="api.weather.com"
          value={hosts}
          onChange={(event) => setHosts(event.target.value)}
        />
      </div>
      {failure ? <p className={styles.secretFailure}>{failure}</p> : null}
      <div className={panel.questionActions}>
        <Button
          size="sm"
          onClick={() => void save('space')}
        >Save for this space and send</Button>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => void save('bot')}
        >Only for this bot</Button>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => onDone(null)}
        >Send as text</Button>
      </div>
    </div>
  );
}
