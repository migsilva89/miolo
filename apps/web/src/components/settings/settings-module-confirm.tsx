import { Button, Dialog, DialogContent } from '@miolo/ui';
import frame from '../dialog/dialog-frame.module.css';
import own from './settings-modules.module.css';
import type { ReactNode } from 'react';

interface SettingsModuleConfirmProps {
  title: string;
  confirm: string;
  isBusy?: boolean;
  children: ReactNode;
  onConfirm: () => void;
  onClose: () => void;
}

export function SettingsModuleConfirm({ title, confirm, isBusy = false, children, onConfirm, onClose }: SettingsModuleConfirmProps) {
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
        className={`${frame.frame} ${own.dialog} ${own.small}`}
        overlayClassName={frame.backdrop}
        title={title}
      >
        <div className={own.dialogBody}>
          <h2 className={own.dialogTitle}>{title}</h2>
          {children}
          <div className={own.actions}>
            <Button
              size="sm"
              variant="secondary"
              onClick={onClose}
            >Cancel</Button>
            <Button
              disabled={isBusy}
              size="sm"
              onClick={onConfirm}
            >{confirm}</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
