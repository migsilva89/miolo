import { Tooltip } from '@miolo/ui';
import { Settings } from 'lucide-react';
import { useState } from 'react';
import styles from '../home/home-tools.module.css';
import { SettingsCopyFailed } from './settings-copy-failed';
import { SettingsDialog } from './settings-dialog';
import type { BotTarget, InstanceSummary } from '@miolo/contracts';

interface SettingsRootProps {
  instances: InstanceSummary[];
  onChanged: () => Promise<void>;
  onOpen: (instanceId: string, editing: boolean) => void;
  onChat: (bot: BotTarget) => void;
  onMedia: (instanceId: string) => void;
  onWelcome: () => void;
  onAddSpace: () => void;
  isOpen: boolean;
  setIsOpen: (isOpen: boolean) => void;
}

export function SettingsRoot({ instances, isOpen, setIsOpen, onChanged, onOpen, onChat, onMedia, onWelcome, onAddSpace }: SettingsRootProps) {
  const [isAtStorage, setIsAtStorage] = useState(false);

  return (
    <div className={styles.tools}>
      <SettingsCopyFailed
        key={String(isOpen)}
        onOpen={() => {
          setIsAtStorage(true);
          setIsOpen(true);
        }}
      />
      <Tooltip content="Settings" side="bottom">
        <button
          aria-label="Settings"
          className={styles.tool}
          type="button"
          onClick={() => {
            setIsAtStorage(false);
            setIsOpen(true);
          }}
        >
          <Settings size={16} />
        </button>
      </Tooltip>
      {isOpen ? (
        <SettingsDialog
          instances={instances}
          isAtStorage={isAtStorage}
          onAddSpace={() => {
            setIsOpen(false);
            onAddSpace();
          }}
          onChanged={onChanged}
          onChat={(bot) => {
            setIsOpen(false);
            onChat(bot);
          }}
          onClose={() => {
            setIsAtStorage(false);
            setIsOpen(false);
          }}
          onMedia={(instanceId) => {
            setIsOpen(false);
            onMedia(instanceId);
          }}
          onOpen={(instanceId, editing) => {
            setIsOpen(false);
            onOpen(instanceId, editing);
          }}
          onWelcome={() => {
            setIsOpen(false);
            onWelcome();
          }}
        />
      ) : null}
    </div>
  );
}
