import { app, dialog, systemPreferences } from 'electron';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import type * as ElectronTypes from 'electron';

const windowPermissionFile = z.record(z.string(), z.boolean());

// Harmless, and every browser gives them without asking.
const WINDOW_PERMISSION_FREE = new Set(['fullscreen', 'clipboard-sanitized-write', 'pointerLock', 'keyboardLock', 'screen-wake-lock', 'mediaKeySystem', 'persistent-storage', 'storage-access', 'top-level-storage-access', 'speaker-selection']);

const WINDOW_PERMISSION_ASKS: Record<string, string> = {
  camera: 'use your camera',
  microphone: 'use your microphone',
  'camera and microphone': 'use your camera and microphone',
  geolocation: 'know your location',
  notifications: 'show you notices',
  'clipboard-read': 'read what you copied',
};

type WindowPermissionDetails = Partial<
  ElectronTypes.PermissionRequest & ElectronTypes.MediaAccessPermissionRequest & ElectronTypes.OpenExternalPermissionRequest
>;

function windowPermissionPath(): string {
  return join(app.getPath('userData'), 'site-permissions.json');
}

function windowPermissionRead(): Record<string, boolean> {
  try {
    return windowPermissionFile.parse(JSON.parse(readFileSync(windowPermissionPath(), 'utf8')));
  } catch {
    return {};
  }
}

function windowPermissionWrite(answers: Record<string, boolean>): void {
  writeFileSync(windowPermissionPath(), JSON.stringify(answers), { mode: 0o600 });
}

function windowPermissionOrigin(address: string | undefined): string | null {
  return address && URL.canParse(address) ? new URL(address).origin : null;
}

function windowPermissionName(permission: string, { mediaTypes }: WindowPermissionDetails): string {
  if (permission !== 'media') {
    return permission;
  }

  const isVideo = mediaTypes?.includes('video') ?? false;
  const isAudio = mediaTypes?.includes('audio') ?? false;

  if (isVideo && isAudio) {
    return 'camera and microphone';
  }

  return isVideo ? 'camera' : 'microphone';
}

// macOS asks once more, for Miolo itself, the first time any page uses the camera or the microphone.
async function windowPermissionSystem(name: string): Promise<boolean> {
  if (process.platform !== 'darwin') {
    return true;
  }

  const hasCamera = !name.includes('camera') || await systemPreferences.askForMediaAccess('camera');

  return hasCamera && (!name.includes('microphone') || systemPreferences.askForMediaAccess('microphone'));
}

async function windowPermissionAsk(windowMain: ElectronTypes.BrowserWindow, partition: string, name: string, origin: string, wanted: string): Promise<boolean> {
  const key = `${partition} ${origin} ${name}`;
  const known = windowPermissionRead()[key] as boolean | undefined;

  if (known !== undefined) {
    return known;
  }

  const { response } = await dialog.showMessageBox(windowMain, {
    type: 'question',
    message: `${new URL(origin).host} wants to ${wanted}`,
    detail: 'Miolo remembers your answer for this site in this space.',
    buttons: ['Allow', 'Block', 'Not now'],
    defaultId: 2,
    cancelId: 2,
  });

  if (response !== 2) {
    windowPermissionWrite({ ...windowPermissionRead(), [key]: response === 0 });
  }

  return response === 0;
}

async function windowPermissionDecide(
  windowMain: ElectronTypes.BrowserWindow,
  partition: string,
  permission: string,
  details: WindowPermissionDetails,
): Promise<boolean> {
  if (WINDOW_PERMISSION_FREE.has(permission)) {
    return true;
  }

  const origin = windowPermissionOrigin(details.requestingUrl);

  if (!origin) {
    return false;
  }

  // A link such as mailto: or zoommtg: opens another app.
  if (permission === 'openExternal') {
    const scheme = /^[a-z][a-z0-9+.-]*:/iu.exec(details.externalURL ?? '')?.[0] ?? '';

    return scheme !== '' && !/^(?:file|javascript|data|smb|vbscript):/iu.test(scheme) && windowPermissionAsk(windowMain, partition, `open ${scheme}`, origin, `open another app (${scheme} link)`);
  }

  const name = windowPermissionName(permission, details);
  const wanted = WINDOW_PERMISSION_ASKS[name] as string | undefined;

  return wanted !== undefined && await windowPermissionAsk(windowMain, partition, name, origin, wanted) && windowPermissionSystem(name);
}

// What a page in a space's browser may do is the owner's answer, per site and per space. Anything Miolo has no words
// for is refused.
export function windowPermissionWatch(space: ElectronTypes.Session, partition: string, windowMain: ElectronTypes.BrowserWindow): void {
  space.setPermissionRequestHandler((_contents, permission, callback, details) => {
    void (async () => {
      try {
        callback(await windowPermissionDecide(windowMain, partition, permission, details));
      } catch (error) {
        console.error('[window] A site permission could not be asked:', error);
        callback(false);
      }
    })();
  });

  space.setPermissionCheckHandler((_contents, permission, requestingOrigin, { mediaType }) => {
    const name = permission === 'media' ? { video: 'camera', audio: 'microphone', unknown: 'microphone' }[mediaType ?? 'unknown'] : permission;
    const origin = windowPermissionOrigin(requestingOrigin);

    return WINDOW_PERMISSION_FREE.has(permission) || windowPermissionRead()[`${partition} ${origin} ${name}`];
  });
}

export function windowPermissionForget(partition: string): void {
  windowPermissionWrite(Object.fromEntries(Object.entries(windowPermissionRead()).filter(([key]) => !key.startsWith(`${partition} `))));
}

// Miolo's own pages listen while the owner dictates, and copy text; nothing else.
export function windowPermissionOwn(space: ElectronTypes.Session, isOwn: (address: string) => boolean): void {
  const windowPermissionAllowed = new Set(['media', 'clipboard-sanitized-write', 'clipboard-read', 'fullscreen']);

  space.setPermissionRequestHandler((_contents, permission, callback, details) => {
    callback(windowPermissionAllowed.has(permission) && isOwn(details.requestingUrl));
  });
  space.setPermissionCheckHandler((_contents, permission, requestingOrigin) => windowPermissionAllowed.has(permission) && isOwn(requestingOrigin));
}
