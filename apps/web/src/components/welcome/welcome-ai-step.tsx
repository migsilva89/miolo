import { BotFace, Button, DropdownMenu, ProviderLogo } from '@miolo/ui';
import { Check, KeyRound } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useProviders } from '../../hooks/use-providers';
import { rpc } from '../../services/rpc/rpc.client';
import { DialogAi } from '../dialog/dialog-ai';
import { DialogAiSession } from '../dialog/dialog-ai-session';
import styles from './welcome-ai.module.css';
import { WelcomeFrame } from './welcome-frame';
import { WELCOME_AI_FEATURED, WELCOME_AI_HIDDEN, WELCOME_EXAMPLES } from './welcome.constants';
import { welcomeAiLine, welcomeAiRecommended } from './welcome.utils';
import type { ProviderDetected } from '@miolo/contracts';

interface WelcomeAiStepProps {
  index: number;
  onBack: () => void;
  onNext: () => void;
}

export function WelcomeAiStep({ index, onBack, onNext }: WelcomeAiStepProps) {
  const providersState = useProviders();
  const { list, models, reload } = providersState;
  const [isKeys, setIsKeys] = useState(false);
  const [detected, setDetected] = useState<ProviderDetected[]>([]);
  const [failure, setFailure] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [extraId, setExtraId] = useState<string | null>(null);
  const providers = list?.providers ?? [];
  const featuredIds: string[] = WELCOME_AI_FEATURED.map((featured) => featured.id);
  const connected = providers.filter((provider) => provider.connected);
  const others = providers.filter((provider) => !featuredIds.includes(provider.id) && (provider.connected || (provider.authTypes.includes('oauth') && !WELCOME_AI_HIDDEN.includes(provider.id))));
  const more = others.filter((provider) => !provider.connected && provider.id !== extraId);
  const session = list?.session ?? null;
  const pending = session?.status === 'pending' ? session : null;
  const ownModels = models.filter((model) => connected.some((provider) => provider.id === model.provider));
  const saved = models.find((model) => model.provider === list?.defaultModel?.provider && model.id === list.defaultModel.id) ?? null;
  const chosen = saved ?? connected.map((provider) => welcomeAiRecommended(models, provider.id)).find((model) => model !== null) ?? null;
  const chosenProvider = providers.find((provider) => provider.id === chosen?.provider);

  useEffect(() => {
    void rpc.providers.detect().then(setDetected, () => undefined);
  }, []);

  const run = async (action: () => Promise<void>) => {
    try {
      setFailure(null);
      await action();
    } catch (error) {
      setFailure(error instanceof Error ? error.message : String(error));
    }

    await reload();
  };

  const signIn = (providerId: string) => void run(async () => {
    await rpc.providers.connect({
      providerId,
      authType: 'oauth',
      isBrowserOnly: true,
    });
  });

  const cancel = (sessionId: string) => void run(async () => {
    await rpc.providers.cancel({ id: sessionId });
  });

  const next = async () => {
    if (!chosen) {
      return;
    }

    setIsSaving(true);

    if (!saved) {
      await rpc.providers.setDefault({ model: { provider: chosen.provider, id: chosen.id } });
    }

    onNext();
  };

  if (isKeys) {
    return (
      <WelcomeFrame
        actions={(
          <Button
            size="sm"
            onClick={() => {
              setIsKeys(false);
              void reload();
            }}
          >Done</Button>
        )}
        index={index}
        text="Every provider Miolo knows, including the ones you use with an API key. Miolo keeps keys in the system's secret store."
        title="Use an API key"
        onBack={() => {
          setIsKeys(false);
          void reload();
        }}
      >
        <div className={styles.keys}>
          <DialogAi
            all
            providers={providersState}
          />
        </div>
      </WelcomeFrame>
    );
  }

  return (
    <WelcomeFrame
      actions={(
        <>
          {chosen ? null : (
            <Button
              size="sm"
              variant="ghost"
              onClick={onNext}
            >Skip</Button>
          )}
          <Button
            disabled={!chosen || isSaving}
            size="sm"
            onClick={() => void next()}
          >Next</Button>
        </>
      )}
      index={index}
      picture={(
        <span
          aria-hidden="true"
          className={styles.faces}
          data-awake={connected.length > 0 || undefined}
        >
          {WELCOME_EXAMPLES.map((example) => example.faces[0]).map((face) => (
            <span className={styles.face} key={`${face.body}-${face.color}`}>
              <BotFace
                body={face.body}
                color={face.color}
                mood="resting"
                size={40}
              />
            </span>
          ))}
        </span>
      )}
      text="They think with your own AI plan. Sign in once and every bot uses it; Miolo never pays or shares anything for you."
      title="Give your bots a brain"
      onBack={onBack}
    >
      <div className={styles.rows}>
        {WELCOME_AI_FEATURED.map((featured) => {
          const provider = providers.find((candidate) => candidate.id === featured.id);
          const waiting = pending?.providerId === featured.id ? pending : null;
          const opened = waiting?.events.find((event) => event.type === 'auth_url');
          const here = detected.find((candidate) => candidate.provider === featured.id) ?? null;

          return (
            <div
              className={styles.row}
              data-on={provider?.connected ? true : undefined}
              key={featured.id}
            >
              <span className={styles.logo}><ProviderLogo providerId={featured.id} /></span>
              <span className={styles.text}>
                <b>{featured.name}</b>
                {waiting ? (
                  <small className={styles.waiting}>
                    <i className={styles.spin} />
                    Finish in your browser…
                    {opened?.type === 'auth_url' ? (
                      <a
                        href={opened.url}
                        rel="noreferrer"
                        target="_blank"
                      >Open it again</a>
                    ) : null}
                  </small>
                ) : <small>{welcomeAiLine(featured.how, provider?.connected === true, here)}</small>}
              </span>
              {provider?.connected ? <span className={styles.tag}><Check size={11} /> Connected</span> : null}
              {provider && !provider.connected && waiting ? (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => cancel(waiting.id)}
                >Cancel</Button>
              ) : null}
              {provider && !provider.connected && !waiting ? (
                <Button
                  disabled={pending !== null}
                  size="sm"
                  variant={here ? 'primary' : 'secondary'}
                  onClick={() => signIn(featured.id)}
                >{here ? 'Use it' : 'Sign in'}</Button>
              ) : null}
            </div>
          );
        })}
      </div>
      <div className={styles.others}>
        {others.filter((provider) => provider.connected || provider.id === extraId).map((provider) => (
          <div className={styles.other} key={provider.id}>
            <span className={styles.logoSmall}><ProviderLogo providerId={provider.id} /></span>
            <b>{provider.name}</b>
            {provider.connected ? <span className={styles.tag}><Check size={11} /> Connected</span> : (
              <Button
                disabled={pending !== null}
                size="sm"
                variant="secondary"
                onClick={() => signIn(provider.id)}
              >Sign in</Button>
            )}
          </div>
        ))}
        {pending && !featuredIds.includes(pending.providerId) ? (
          <div className={styles.other}>
            <DialogAiSession
              session={pending}
              onCancel={() => cancel(pending.id)}
              onReply={(promptId, answer) => void run(async () => {
                await rpc.providers.answer({
                  id: pending.id,
                  promptId,
                  answer,
                });
              })}
            />
          </div>
        ) : null}
        <div className={styles.other}>
          <span>Another provider</span>
          <DropdownMenu
            align="end"
            items={[
              ...more.map((provider) => ({
                label: provider.name,
                icon: <ProviderLogo providerId={provider.id} />,
                onSelect: () => setExtraId(provider.id),
              })),
              { label: 'Use an API key…', icon: <KeyRound size={16} />, onSelect: () => setIsKeys(true) },
            ]}
            label="More"
          />
        </div>
      </div>
      {chosen ? (
        <div className={styles.model}>
          <span className={styles.logoSmall}><ProviderLogo providerId={chosen.provider} /></span>
          <span>
            <b>{chosen.name}</b>
            <small>{saved ? `Your bots think with this ${chosenProvider?.name ?? ''} model.` : 'Your bots will think with this model. Recommended: good and fast.'}</small>
          </span>
          <DropdownMenu
            items={ownModels.map((model) => ({
              label: model.name,
              onSelect: () => void run(async () => {
                await rpc.providers.setDefault({ model: { provider: model.provider, id: model.id } });
              }),
            }))}
            label="Change"
          />
        </div>
      ) : null}
      {!chosen && list ? (
        <div className={styles.model}>
          <span className={styles.info}>i</span>
          <span>
            <b>Bots need an AI to think and answer</b>
            <small>Sign in to one above, or skip: you can connect one later in Settings › AI.</small>
          </span>
        </div>
      ) : null}
      {session?.status === 'failed' && session.error ? <p className={styles.error}>{session.error}</p> : null}
      {failure ? <p className={styles.error}>{failure}</p> : null}
    </WelcomeFrame>
  );
}
