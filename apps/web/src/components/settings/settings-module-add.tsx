import { Dialog, DialogContent, SegmentedControl } from '@miolo/ui';
import { X } from 'lucide-react';
import { useState } from 'react';
import frame from '../dialog/dialog-frame.module.css';
import { SettingsModuleAllow } from './settings-module-allow';
import { SettingsModuleFolder } from './settings-module-folder';
import { SettingsModuleInstall } from './settings-module-install';
import own from './settings-modules.module.css';
import type { SystemInfo } from '@miolo/contracts';

const SETTINGS_MODULE_ADD_WAYS = [
  { value: 'git', label: 'From a git link' },
  { value: 'folder', label: 'From a folder' },
];

interface SettingsModuleAddProps {
  info: SystemInfo;
  onAllow: (on: boolean) => Promise<void>;
  onAdded: () => Promise<void>;
  onClose: () => void;
}

export function SettingsModuleAdd({ info, onAllow, onAdded, onClose }: SettingsModuleAddProps) {
  const [way, setWay] = useState('git');
  const { saved, running } = info.customModules;

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
    >
      <DialogContent
        bare
        className={`${frame.frame} ${own.dialog}`}
        overlayClassName={frame.backdrop}
        title="Add module"
      >
        <div className={own.dialogBody}>
          <div className={own.dialogHead}>
            <h2 className={own.dialogTitle}>Add module</h2>
            <button
              aria-label="Close"
              className={own.close}
              type="button"
              onClick={onClose}
            >
              <X size={15} />
            </button>
          </div>
          <SegmentedControl
            label="How to add it"
            options={SETTINGS_MODULE_ADD_WAYS}
            value={way}
            onValueChange={setWay}
          />
          <SettingsModuleAllow
            isRunning={running}
            isSaved={saved}
            onAllow={() => void onAllow(true)}
          />
          {way === 'git' ? (
            <SettingsModuleInstall
              isAllowed={running}
              onInstalled={onAdded}
            />
          ) : (
            <SettingsModuleFolder onAdded={onAdded} />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
