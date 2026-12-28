import { Button, DropdownMenu, ProviderLogo } from '@miolo/ui';
import { Check } from 'lucide-react';
import { Fragment, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import { DialogAiSession } from './dialog-ai-session';
import styles from './dialog.module.css';
import type { useProviders } from '../../hooks/use-providers';
import type { ProviderCloseMemory, ProviderSummary } from '@miolo/contracts';

const DIALOG_FEATURED = ['anthropic', 'openai-codex'];

const DIALOG_HIDDEN = ['openai', 'radius'];

const DIALOG_CLOSE_MEMORY = [
  { closeMemory: 'ask', label: 'Ask me' },
  { closeMemory: 'auto', label: 'Save on its own' },
  { closeMemory: 'off', label: "Don't save" },
] as const satisfies { closeMemory: ProviderCloseMemory; label: string }[];

interface DialogAiProps {
  all?: boolean;
  only?: string[];
  providers: ReturnType<typeof useProviders>;
}

export function DialogAi({ all = false, only, providers: { list, models, reload } }: DialogAiProps) {
  const [extraId, setExtraId] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const providers = (list?.providers ?? []).filter((provider) => (only ? only.includes(provider.id) : all || provider.connected || provider.authTypes.includes('oauth')));

  const dialogAiIsShown = (provider: ProviderSummary) => (
    only !== undefined || provider.connected || provider.id === extraId || (provider.authTypes.includes('oauth') && !DIALOG_HIDDEN.includes(provider.id))
  );

  const featured = providers.filter((provider) => DIALOG_FEATURED.includes(provider.id));
  const accounts = providers.filter((provider) => !DIALOG_FEATURED.includes(provider.id) && dialogAiIsShown(provider));
  const shown = [...featured, ...accounts];
  const others = providers.filter((provider) => !shown.includes(provider));
  const latest = list?.session ?? null;
  const session = latest?.status === 'pending' ? latest : null;
  const isSessionInRow = shown.some((provider) => provider.id === latest?.providerId);
  const connected = providers.filter((provider) => provider.connected).map((provider) => provider.id);
  const ownModels = only ? [] : models.filter((model) => connected.includes(model.provider));
  const current = models.find((model) => model.provider === list?.defaultModel?.provider && model.id === list.defaultModel.id);
  const background = models.find((model) => model.provider === list?.backgroundModel?.provider && model.id === list.backgroundModel.id);
  const providerName = (id: string) => providers.find((provider) => provider.id === id)?.name ?? id;

  const run = async (action: () => Promise<void>) => {
    try {
      setFailure(null);
      await action();
    } catch (error) {
      setFailure(error instanceof Error ? error.message : String(error));
    }

    await reload();
  };

  const sessionView = session ? (
    <DialogAiSession
      session={session}
      onCancel={() => void run(async () => {
        await rpc.providers.cancel({ id: session.id });
      })}
      onReply={(promptId, answer) => void run(async () => {
        await rpc.providers.answer({
          id: session.id,
          promptId,
          answer,
        });
      })}
    />
  ) : null;

  const sessionError = latest?.status === 'failed' && latest.error ? <p className={styles.error}>{latest.error}</p> : null;
  const sessionStep = sessionView ?? sessionError;

  return (
    <>
      <div className={styles.rows}>
        {shown.map((provider) => (
          <Fragment key={provider.id}>
            <div className={styles.rowItem}>
              <span className={styles.badge}><ProviderLogo providerId={provider.id} /></span>
              <span className={styles.rowText}>
                {provider.name}
                <span>{provider.connected ? 'Connected' : 'Not connected'}</span>
              </span>
              {provider.connected ? <span className={styles.ok}><Check size={14} /></span> : null}
              {provider.connected && all && provider.source === 'stored' ? (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => void run(async () => {
                    await rpc.providers.disconnect({ providerId: provider.id });
                  })}
                >Sign out</Button>
              ) : null}
              {provider.connected ? null : provider.authTypes.filter((authType) => (authType === 'oauth' ? !DIALOG_HIDDEN.includes(provider.id) : all || only !== undefined)).map((authType) => (
                <Button
                  disabled={session !== null}
                  key={authType}
                  size="sm"
                  variant="secondary"
                  onClick={() => void run(async () => {
                    await rpc.providers.connect({ providerId: provider.id, authType });
                  })}
                >{authType === 'oauth' ? 'Sign in' : 'API key'}</Button>
              ))}
            </div>
            {sessionStep && latest?.providerId === provider.id ? <div className={styles.rowSession}>{sessionStep}</div> : null}
          </Fragment>
        ))}
        {others.length > 0 ? (
          <div className={styles.rowItem}>
            <span className={styles.rowText}>Another provider</span>
            <DropdownMenu
              items={others.map((provider) => ({
                label: provider.name,
                icon: <ProviderLogo providerId={provider.id} />,
                onSelect: () => setExtraId(provider.id),
              }))}
              label="More"
            />
          </div>
        ) : null}
        {ownModels.length > 0 ? (
          <div className={styles.rowItem}>
            <span className={styles.rowText}>
              Default model
              <span>Every bot uses it unless you pick another.</span>
            </span>
            <DropdownMenu
              items={ownModels.map((model) => ({
                label: model.name,
                onSelect: () => void run(async () => {
                  await rpc.providers.setDefault({ model: { provider: model.provider, id: model.id } });
                }),
              }))}
              label={current?.name ?? 'Choose'}
            />
          </div>
        ) : null}
        {ownModels.length > 0 ? (
          <div className={styles.rowItem}>
            <span className={styles.rowText}>
              Model for background work
              <span>Reads each chat afterwards to keep the bot&apos;s memory and offer skills.</span>
            </span>
            <DropdownMenu
              items={[
                {
                  label: 'Automatic',
                  onSelect: () => void run(async () => {
                    await rpc.providers.setBackground({ model: null });
                  }),
                },
                ...ownModels.map((model) => ({
                  label: `${model.name} · ${providerName(model.provider)}`,
                  onSelect: () => void run(async () => {
                    await rpc.providers.setBackground({ model: { provider: model.provider, id: model.id } });
                  }),
                })),
              ]}
              label={background ? `${background.name} · ${providerName(background.provider)}` : 'Automatic'}
            />
          </div>
        ) : null}
        {ownModels.length > 0 ? (
          <div className={styles.rowItem}>
            <span className={styles.rowText}>
              When you close a chat
              <span>What the bot keeps from it. Bots with Learn on its own off never save.</span>
            </span>
            <DropdownMenu
              items={DIALOG_CLOSE_MEMORY.map(({ closeMemory, label }) => ({
                label,
                onSelect: () => void run(async () => {
                  await rpc.providers.setCloseMemory({ closeMemory });
                }),
              }))}
              label={DIALOG_CLOSE_MEMORY.find((choice) => choice.closeMemory === (list?.closeMemory ?? 'ask'))?.label ?? 'Ask me'}
            />
          </div>
        ) : null}
      </div>
      {isSessionInRow ? null : sessionStep}
      {failure ? <p className={styles.error}>{failure}</p> : null}
    </>
  );
}
