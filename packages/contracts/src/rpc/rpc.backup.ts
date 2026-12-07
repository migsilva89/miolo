import { backupFolderInput, backupLast, backupMakeInput, backupMakeResult, backupPreview, backupRestoreInput, backupRestoreResult, backupSchedule, backupState } from '../types/backup.types';
import { ocAuth, ocWrite } from './rpc.bases';

export const backupContract = {
  state: ocAuth.output(backupState),
  make: ocWrite.input(backupMakeInput).output(backupMakeResult),
  preview: ocWrite.input(backupFolderInput).output(backupPreview),
  restore: ocWrite.input(backupRestoreInput).output(backupRestoreResult),
  schedule: ocWrite.input(backupSchedule).output(backupState),
  now: ocWrite.output(backupLast),
};
