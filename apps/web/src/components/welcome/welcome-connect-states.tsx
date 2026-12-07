import { Button } from '@miolo/ui';
import { Check } from 'lucide-react';
import { useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import styles from './welcome-connect.module.css';
import type { SettingsProperty } from '../../types/settings.types';
import type { CardState, SignInSession } from '@miolo/contracts';
import type { ReactNode } from 'react';

interface WelcomeConnectStatesLineProps {
  mark: 'spin' | 'ok' | 'warn' | 'info';
  title: string;
  text: ReactNode;
}

function WelcomeConnectStatesLine({ mark, title, text }: WelcomeConnectStatesLineProps) {
  return (
    <div className={styles.line}>
      {mark === 'spin' ? <span className={styles.spin} /> : null}
      {mark === 'ok' ? <span className={styles.ok}><Check size={13} /></span> : null}
      {mark === 'warn' ? <span className={styles.warn}>!</span> : null}
      {mark === 'info' ? <span className={styles.info}>i</span> : null}
      <span>
        <b>{title}</b>
        <span>{text}</span>
      </span>
    </div>
  );
}

interface WelcomeConnectStatesStepProps {
  label: string;
  state: 'done' | 'now' | 'later';
}

function WelcomeConnectStatesStep({ label, state }: WelcomeConnectStatesStepProps) {
  return (
    <span className={styles.step} data-state={state}>
      <i>
        {state === 'done' ? <Check size={12} /> : null}
        {state === 'now' ? <span className={styles.spinSmall} /> : null}
        {state === 'later' ? '·' : null}
      </i>
      {label}
    </span>
  );
}

interface WelcomeConnectStatesWorkingProps {
  name: string;
  account: string | null;
  hasSignIn: boolean;
  isReading: boolean;
}

export function WelcomeConnectStatesWorking({ name, account, hasSignIn, isReading }: WelcomeConnectStatesWorkingProps) {
  return (
    <>
      <WelcomeConnectStatesLine
        mark="spin"
        text="Usually takes a few seconds."
        title={isReading || account ? `Reading your ${name}…` : `Connecting to ${name}…`}
      />
      <div className={styles.steps}>
        <WelcomeConnectStatesStep label="Space added" state="done" />
        {hasSignIn ? (
          <WelcomeConnectStatesStep
            label={account ? `Signed in as ${account}` : `Looking for your ${name} login on this computer`}
            state={account || isReading ? 'done' : 'now'}
          />
        ) : null}
        <WelcomeConnectStatesStep label="Reading what is there" state={isReading || account ? 'now' : 'later'} />
      </div>
    </>
  );
}

interface WelcomeConnectStatesSignInProps {
  name: string;
  reason: string | null;
  isBusy: boolean;
  onStart: () => void;
  onPaste: () => void;
}

export function WelcomeConnectStatesSignIn({ name, reason, isBusy, onStart, onPaste }: WelcomeConnectStatesSignInProps) {
  return (
    <>
      <WelcomeConnectStatesLine
        mark="warn"
        text={reason ?? `No ${name} login was found on this computer. Sign in in your browser, or paste a key.`}
        title={`Sign in to ${name}`}
      />
      <span className={styles.actions}>
        <Button
          disabled={isBusy}
          size="sm"
          type="button"
          onClick={onStart}
        >Sign in with {name}</Button>
        <Button
          size="sm"
          type="button"
          variant="ghost"
          onClick={onPaste}
        >Paste a key instead</Button>
      </span>
    </>
  );
}

interface WelcomeConnectStatesFoundProps {
  name: string;
  account: string;
  isBusy: boolean;
  onUse: () => void;
  onOther: () => void;
}

export function WelcomeConnectStatesFound({ name, account, isBusy, onUse, onOther }: WelcomeConnectStatesFoundProps) {
  return (
    <>
      <WelcomeConnectStatesLine
        mark="info"
        text={`This computer is already signed in to ${name} as ${account}. Miolo can use that login, or another account of yours.`}
        title={`Use ${account}?`}
      />
      <span className={styles.actions}>
        <Button
          disabled={isBusy}
          size="sm"
          type="button"
          onClick={onUse}
        >Use {account}</Button>
        <Button
          size="sm"
          type="button"
          variant="ghost"
          onClick={onOther}
        >Use another account</Button>
      </span>
    </>
  );
}

interface WelcomeConnectStatesDeviceProps {
  name: string;
  session: SignInSession;
}

export function WelcomeConnectStatesDevice({ name, session }: WelcomeConnectStatesDeviceProps) {
  const [isCopied, setIsCopied] = useState(false);

  return (
    <>
      <WelcomeConnectStatesLine
        mark="spin"
        text={`${name} opened in your browser. Enter this code there, then come back.`}
        title="Approve Miolo in your browser"
      />
      <span className={styles.actions}>
        <strong className={styles.code}>{session.userCode}</strong>
        <Button
          size="sm"
          type="button"
          variant="secondary"
          onClick={() => void navigator.clipboard.writeText(session.userCode).then(() => setIsCopied(true))}
        >{isCopied ? 'Copied' : 'Copy'}</Button>
        <Button
          size="sm"
          type="button"
          variant="secondary"
          onClick={() => void rpc.system.openUrl({ url: session.verificationUri })}
        >Open {name} again</Button>
      </span>
      <div className={styles.steps}>
        <WelcomeConnectStatesStep label="Waiting for you to approve…" state="now" />
      </div>
    </>
  );
}

interface WelcomeConnectStatesPasteProps {
  name: string;
  reason: string | null;
  isBusy: boolean;
  onCheck: (value: string) => void;
}

export function WelcomeConnectStatesPaste({ name, reason, isBusy, onCheck }: WelcomeConnectStatesPasteProps) {
  const [value, setValue] = useState('');

  return (
    <form
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault();
        onCheck(value.trim());
      }}
    >
      <WelcomeConnectStatesLine
        mark="warn"
        text={reason ?? `Make one in your ${name} account settings and paste it here. It stays on this computer, in the system store.`}
        title={reason ? 'That key did not work' : `Paste a ${name} key`}
      />
      <input
        aria-label={`${name} key`}
        className={styles.input}
        placeholder={`Paste your ${name} key`}
        type="password"
        value={value}
        onChange={(event) => setValue(event.target.value)}
      />
      <span className={styles.actions}>
        <Button
          disabled={isBusy || value.trim() === ''}
          size="sm"
          type="submit"
        >{isBusy ? 'Checking…' : 'Check and connect'}</Button>
      </span>
      <div className={styles.steps}>
        <WelcomeConnectStatesStep label="The key is checked before going on." state="later" />
      </div>
    </form>
  );
}

interface WelcomeConnectStatesFieldsProps {
  name: string;
  fields: [string, SettingsProperty][];
  isBusy: boolean;
  onSave: (filled: Record<string, string>) => void;
}

export function WelcomeConnectStatesFields({ name, fields, isBusy, onSave }: WelcomeConnectStatesFieldsProps) {
  const [draft, setDraft] = useState<Record<string, string>>({});

  return (
    <form
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault();
        onSave(draft);
      }}
    >
      <WelcomeConnectStatesLine
        mark="info"
        text="Nothing to sign in to. Fill this in and it starts."
        title={`${name} needs ${fields.length === 1 ? 'one thing' : `${fields.length} things`}`}
      />
      {fields.map(([key, property]) => (
        <label className={styles.field} key={key}>
          <span>{property.title ?? key}</span>
          <input
            className={styles.input}
            value={draft[key] ?? ''}
            onChange={(event) => setDraft({ ...draft, [key]: event.target.value })}
          />
          {property.description ? <small>{property.description}</small> : null}
        </label>
      ))}
      <span className={styles.actions}>
        <Button
          disabled={isBusy || fields.some(([key]) => (draft[key] ?? '').trim() === '')}
          size="sm"
          type="submit"
        >Save and connect</Button>
      </span>
    </form>
  );
}

interface WelcomeConnectStatesDoneProps {
  name: string;
  account: string | null;
  state: CardState | null;
}

export function WelcomeConnectStatesDone({ name, account, state }: WelcomeConnectStatesDoneProps) {
  const isWarning = state?.level === 'broken';

  return (
    <>
      <WelcomeConnectStatesLine
        mark={isWarning ? 'warn' : 'ok'}
        text={state?.reason}
        title={account ? `Connected as ${account}` : `${name} is ready`}
      />
      <div className={styles.steps}>
        <WelcomeConnectStatesStep label="You can change this later in the space's settings." state="later" />
      </div>
    </>
  );
}
