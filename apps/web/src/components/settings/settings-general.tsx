import { systemBrowserHomeInput } from '@miolo/contracts';
import { Button, Input, SegmentedControl } from '@miolo/ui';
import { useState } from 'react';
import { useLargeQuestions } from '../../hooks/use-large-questions';
import { useLook } from '../../hooks/use-look';
import { useNavNames } from '../../hooks/use-nav-names';
import { useNavSide } from '../../hooks/use-nav-side';
import { rpc } from '../../services/rpc/rpc.client';
import { settingsLook, settingsNavNames, settingsNavSide } from '../../types/settings.types';
import styles from '../dialog/dialog.module.css';
import { SettingsNotices } from './settings-notices';
import type { SystemInfo } from '@miolo/contracts';

interface SettingsGeneralProps {
  info: SystemInfo;
  onChanged: () => Promise<void>;
  onWelcome: () => void;
}

export function SettingsGeneral({ info, onChanged, onWelcome }: SettingsGeneralProps) {
  const { look, choose } = useLook();
  const navNames = useNavNames();
  const navSide = useNavSide();
  const largeQuestions = useLargeQuestions();
  const [failure, setFailure] = useState<string | null>(null);
  const [home, setHome] = useState(info.browserHome);
  const [homeError, setHomeError] = useState<string | undefined>(undefined);

  const saveHome = async () => {
    const url = /^https?:\/\//u.test(home.trim()) ? home.trim() : `https://${home.trim()}`;
    const parsed = systemBrowserHomeInput.safeParse({ url });

    if (!parsed.success) {
      setHomeError('Write a web address, like google.com.');

      return;
    }

    setHomeError(undefined);

    if (parsed.data.url !== info.browserHome) {
      await rpc.system.browserHome(parsed.data).then(onChanged, () => setHomeError('The start page was not saved.'));
    }
  };

  const startAtLogin = async (on: boolean) => {
    try {
      setFailure(null);
      await rpc.system.startAtLogin({ on });
    } catch (error) {
      setFailure(error instanceof Error ? error.message : String(error));
    }

    await onChanged();
  };

  return (
    <>
      <div className={styles.rows}>
        <div className={styles.rowItem}>
          <span className={styles.rowText}>
            Data folder
            <span className={styles.mono}>{info.dataDir}</span>
          </span>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => void rpc.system.openFolder()}
          >Show</Button>
        </div>
        <div className={styles.rowItem}>
          <span className={styles.rowText}>
            Start with the computer
            <span>{info.startAtLoginSupported ? 'Start Miolo quietly when you log in, so it is always on.' : 'Not available on this system.'}</span>
          </span>
          <input
            aria-checked={info.startAtLogin}
            aria-label="Start with the computer"
            checked={info.startAtLogin}
            className={styles.toggle}
            disabled={!info.startAtLoginSupported}
            role="switch"
            type="checkbox"
            onChange={(event) => void startAtLogin(event.target.checked)}
          />
        </div>
        <div className={styles.rowItem}>
          <span className={styles.rowText}>
            Browser start page
            <span>What the browser shows before any page is open.</span>
          </span>
          <Input
            error={homeError}
            label="Browser start page"
            type="url"
            value={home}
            onBlur={() => void saveHome()}
            onChange={(event) => setHome(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.currentTarget.blur();
              }
            }}
          />
        </div>
        <div className={styles.rowItem}>
          <span className={styles.rowText}>
            Look
            <span>The colours of cards, windows, chats and Boards. Graphite is lighter; Classic is the warm dark.</span>
          </span>
          <SegmentedControl
            label="Look"
            options={[{ value: 'graphite', label: 'Graphite' }, { value: 'classic', label: 'Classic' }]}
            value={look}
            onValueChange={(value) => {
              const parsed = settingsLook.safeParse(value);

              if (parsed.success) {
                choose(parsed.data);
              }
            }}
          />
        </div>
        <div className={styles.rowItem}>
          <span className={styles.rowText}>
            Sidebar
            <span>The side of a space's window that lists your spaces and bots. On this device only.</span>
          </span>
          <SegmentedControl
            label="Sidebar"
            options={[{ value: 'right', label: 'Right' }, { value: 'left', label: 'Left' }]}
            value={navSide.side}
            onValueChange={(value) => {
              const parsed = settingsNavSide.safeParse(value);

              if (parsed.success) {
                navSide.choose(parsed.data);
              }
            }}
          />
        </div>
        <div className={styles.rowItem}>
          <span className={styles.rowText}>
            Sidebar names
            <span>What the sidebar shows while it is collapsed. A space can have a short name for it, in its settings. On this device only.</span>
          </span>
          <SegmentedControl
            label="Sidebar names"
            options={[{ value: 'icons', label: 'Icons only' }, { value: 'names', label: 'Icons and names' }]}
            value={navNames.names}
            onValueChange={(value) => {
              const parsed = settingsNavNames.safeParse(value);

              if (parsed.success) {
                navNames.choose(parsed.data);
              }
            }}
          />
        </div>
        <div className={styles.rowItem}>
          <span className={styles.rowText}>
            Larger text on questions
            <span>Questions a bot asks you, and their choices, in bigger text so they stand out and are easy to tap. On this device only.</span>
          </span>
          <input
            aria-checked={largeQuestions.isLarge}
            aria-label="Larger text on questions"
            checked={largeQuestions.isLarge}
            className={styles.toggle}
            role="switch"
            type="checkbox"
            onChange={(event) => largeQuestions.choose(event.target.checked)}
          />
        </div>
        <div className={styles.rowItem}>
          <span className={styles.rowText}>
            Welcome
            <span>Walk through the first steps again.</span>
          </span>
          <Button
            size="sm"
            variant="secondary"
            onClick={onWelcome}
          >Show again</Button>
        </div>
      </div>
      <SettingsNotices notices={info.notices} onChanged={onChanged} />
      {failure ? <p className={styles.error}>{failure}</p> : null}
    </>
  );
}
