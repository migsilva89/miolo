import { useEffect, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import { settingsFailure, settingsJsonSchema } from '../../types/settings.types';
import { WelcomeConnectStatesDevice, WelcomeConnectStatesDone, WelcomeConnectStatesFields, WelcomeConnectStatesFound, WelcomeConnectStatesPaste, WelcomeConnectStatesSignIn, WelcomeConnectStatesWorking } from './welcome-connect-states';
import styles from './welcome-connect.module.css';
import { WelcomeSpaceCard } from './welcome-space';
import type { WelcomeConnectPhase, WelcomeConnectSetup } from '../../types/welcome.types';
import type { InstanceSummary, ModuleSummary } from '@miolo/contracts';

const WELCOME_CONNECT_POLL_MS = 2000;

const WELCOME_CONNECT_READ_MS = 1200;

interface WelcomeConnectProps {
  module: ModuleSummary;
  instance: InstanceSummary | null;
  instanceId: string;
  onReady: (isReady: boolean) => void;
}

export function WelcomeConnect({ module, instance, instanceId, onReady }: WelcomeConnectProps) {
  const [phase, setPhase] = useState<WelcomeConnectPhase>({ kind: 'loading' });
  const [setup, setSetup] = useState<WelcomeConnectSetup | null>(null);
  const [account, setAccount] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const signInKey = setup?.signInKey ?? null;
  const name = setup?.signInName ?? module.name;
  const level = instance?.state.level;

  useEffect(() => {
    const welcomeConnectStart = async () => {
      const [{ schema }, stored] = await Promise.all([
        rpc.settings.schema({ instanceId }),
        rpc.settings.get({ instanceId }),
      ]);

      const parsed = settingsJsonSchema.parse(schema);
      const entries = Object.entries(parsed.properties);
      const key = entries.find(([, property]) => property.signIn === true && property.secret === true)?.[0] ?? null;

      const needed = entries.filter(([field, property]) => (
        parsed.required.includes(field) && property.default === undefined && !property.secret && !property.choices
      ));

      const toNext = () => setPhase(needed.length > 0 ? { kind: 'fields' } : { kind: 'reading', since: Date.now() });

      if (!key) {
        setSetup({
          signInKey: null,
          signInName: module.name,
          needed,
          values: stored.values,
        });
        toNext();

        return;
      }

      setPhase({ kind: 'looking' });

      const options = await rpc.settings.signIn.options({ instanceId, key });

      setSetup({
        signInKey: key,
        signInName: options.name,
        needed,
        values: stored.values,
      });

      if (stored.secrets[key] && options.account) {
        setAccount(options.account);
        toNext();
      } else if (options.found) {
        setPhase({
          kind: 'found',
          account: options.found,
          hasDeviceFlow: options.deviceFlow,
        });
      } else {
        setPhase(options.deviceFlow ? { kind: 'choose', reason: null } : { kind: 'paste', reason: null });
      }
    };

    void welcomeConnectStart().then(() => setFailure(null), () => setFailure('Miolo could not reach this space. Go back and try again.'));
  }, [instanceId, module.name]);

  const toNext = () => setPhase(setup && setup.needed.length > 0 ? { kind: 'fields' } : { kind: 'reading', since: Date.now() });
  const session = phase.kind === 'device' ? phase.session : null;

  useEffect(() => {
    if (!session || !signInKey) {
      return undefined;
    }

    const welcomeConnectCheck = async () => {
      const next = await rpc.settings.signIn.session({ instanceId });

      if (next?.status === 'done') {
        setAccount((await rpc.settings.signIn.options({ instanceId, key: signInKey })).account);
        setPhase(setup && setup.needed.length > 0 ? { kind: 'fields' } : { kind: 'reading', since: Date.now() });
      } else if (next && next.status !== 'pending') {
        setPhase({ kind: 'choose', reason: next.reason ?? 'The sign-in did not finish. Try again.' });
      }
    };

    const timer = setInterval(() => void welcomeConnectCheck(), WELCOME_CONNECT_POLL_MS);

    return () => clearInterval(timer);
  }, [session, signInKey, instanceId, setup]);

  useEffect(() => {
    if (phase.kind !== 'reading' || level === undefined || level === 'busy') {
      return undefined;
    }

    const timer = setTimeout(() => {
      setPhase({ kind: 'done' });
      onReady(true);
    }, Math.max(0, phase.since + WELCOME_CONNECT_READ_MS - Date.now()));

    return () => clearTimeout(timer);
  }, [phase, level, onReady]);

  const attempt = async (action: () => Promise<void>) => {
    setIsBusy(true);
    setFailure(null);

    try {
      await action();
    } catch (error) {
      const fields = settingsFailure.safeParse(error);

      setFailure(fields.success ? Object.values(fields.data.data.fields).map((item) => item.message).join(' ') : String(error));
    } finally {
      setIsBusy(false);
    }
  };

  const startDevice = async (key: string) => {
    const started = await rpc.settings.signIn.start({ instanceId, key });

    setPhase({ kind: 'device', session: started });
    await rpc.system.openUrl({ url: started.verificationUri });
  };

  const checkKey = async (key: string, value: string) => {
    await rpc.secrets.set({
      instanceId,
      key,
      value,
    });

    const options = await rpc.settings.signIn.options({ instanceId, key });

    if (!options.account) {
      await rpc.secrets.set({
        instanceId,
        key,
        value: null,
      });
      setPhase({ kind: 'paste', reason: `${name} did not accept this key. Check it and paste it again.` });

      return;
    }

    setAccount(options.account);
    toNext();
  };

  const acceptFound = async (key: string, found: string) => {
    await rpc.settings.signIn.useFound({ instanceId, key });
    setAccount(found);
    toNext();
  };

  const saveFields = async (filled: Record<string, string>) => {
    await rpc.settings.set({ instanceId, values: { ...setup?.values, ...filled } });
    setPhase({ kind: 'reading', since: Date.now() });
  };

  return (
    <div className={styles.connect}>
      <WelcomeSpaceCard module={module} />
      <div className={styles.status}>
        {phase.kind === 'loading' || phase.kind === 'looking' || phase.kind === 'reading' ? (
          <WelcomeConnectStatesWorking
            account={account}
            hasSignIn={signInKey !== null}
            isReading={phase.kind === 'reading'}
            name={module.name}
          />
        ) : null}
        {phase.kind === 'found' && signInKey ? (
          <WelcomeConnectStatesFound
            account={phase.account}
            isBusy={isBusy}
            name={name}
            onOther={() => setPhase(phase.hasDeviceFlow ? { kind: 'choose', reason: null } : { kind: 'paste', reason: null })}
            onUse={() => void attempt(async () => acceptFound(signInKey, phase.account))}
          />
        ) : null}
        {phase.kind === 'choose' && signInKey ? (
          <WelcomeConnectStatesSignIn
            isBusy={isBusy}
            name={name}
            reason={phase.reason}
            onPaste={() => setPhase({ kind: 'paste', reason: null })}
            onStart={() => void attempt(async () => startDevice(signInKey))}
          />
        ) : null}
        {phase.kind === 'device' ? <WelcomeConnectStatesDevice name={name} session={phase.session} /> : null}
        {phase.kind === 'paste' && signInKey ? (
          <WelcomeConnectStatesPaste
            isBusy={isBusy}
            name={name}
            reason={phase.reason}
            onCheck={(value) => void attempt(async () => checkKey(signInKey, value))}
          />
        ) : null}
        {phase.kind === 'fields' && setup ? (
          <WelcomeConnectStatesFields
            fields={setup.needed}
            isBusy={isBusy}
            name={module.name}
            onSave={(filled) => void attempt(async () => saveFields(filled))}
          />
        ) : null}
        {phase.kind === 'done' ? (
          <WelcomeConnectStatesDone
            account={account}
            name={module.name}
            state={instance?.state ?? null}
          />
        ) : null}
        {failure ? <p className={styles.error}>{failure}</p> : null}
      </div>
    </div>
  );
}
