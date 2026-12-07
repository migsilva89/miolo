import { z } from 'zod';

export const BACKUP_FOLDER_EVENT = 'miolo-folder';

export const BACKUP_PHRASE_MIN = 8;

export const backupRestored = z.object({
  at: z.number(),
  from: z.string(),
  before: z.string().nullable(),
  error: z.string().nullable(),
});

export const BACKUP_KEEP_MAX = 30;

export const backupSchedule = z.object({
  on: z.boolean(),
  folder: z.string().min(1).nullable(),
  time: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/u),
  keep: z.number().int().min(1).max(BACKUP_KEEP_MAX),
});

export const BACKUP_SCHEDULE_DEFAULT: z.infer<typeof backupSchedule> = { on: false, folder: null, time: '20:00', keep: 2 };

export const backupLast = z.object({
  at: z.number(),
  isOk: z.boolean(),
  path: z.string().nullable(),
  files: z.number(),
  bytes: z.number(),
  error: z.string().nullable(),
});

export const backupState = z.object({
  restored: backupRestored.nullable(),
  schedule: backupSchedule,
  last: backupLast.nullable(),
});

export const backupFolderInput = z.object({ folder: z.string().min(1) });

export const backupMakeInput = z.object({
  folder: z.string().min(1),
  phrase: z.string().min(BACKUP_PHRASE_MIN).nullable().default(null),
});

export const backupMakeResult = z.object({
  path: z.string(),
  files: z.number(),
  bytes: z.number(),
  keys: z.number().nullable(),
});

export const backupPreview = z.object({
  folder: z.string(),
  createdAt: z.string(),
  mioloVersion: z.string(),
  spaces: z.array(z.string()),
  bots: z.array(z.string()),
  hasKeys: z.boolean(),
  isHereUsed: z.boolean(),
  problem: z.string().nullable(),
});

export const backupRestoreInput = z.object({
  folder: z.string().min(1),
  phrase: z.string().min(1).nullable().default(null),
});

export const backupRestoreResult = z.object({ safetyCopy: z.string().nullable() });

export const backupServiceRestart = z.object({ serviceRestart: z.literal(true) });

export const backupFolderAsk = z.object({ folderAsk: z.object({ id: z.string().min(1).max(64) }) });

export const backupFolderAnswer = z.object({ id: z.string(), path: z.string().nullable() });

export type BackupSchedule = z.infer<typeof backupSchedule>;
export type BackupLast = z.infer<typeof backupLast>;
export type BackupState = z.infer<typeof backupState>;
export type BackupFolderAnswer = z.infer<typeof backupFolderAnswer>;
export type BackupFolderAsk = z.infer<typeof backupFolderAsk>;
export type BackupPreview = z.infer<typeof backupPreview>;
export type BackupMakeInput = z.infer<typeof backupMakeInput>;
export type BackupMakeResult = z.infer<typeof backupMakeResult>;
export type BackupFolderInput = z.infer<typeof backupFolderInput>;
export type BackupRestoreResult = z.infer<typeof backupRestoreResult>;
export type BackupRestoreInput = z.infer<typeof backupRestoreInput>;
export type BackupRestored = z.infer<typeof backupRestored>;
export type BackupServiceRestart = z.infer<typeof backupServiceRestart>;
