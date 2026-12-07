import type { DownloadProgram } from '../../types/download.types';

const COMPUTER_DRIVER_URL = 'https://github.com/trycua/cua/releases/download/cua-driver-rs-v0.52.9';

const COMPUTER_DRIVER_MACOS = {
  url: `${COMPUTER_DRIVER_URL}/cua-driver-rs-0.52.9-darwin-universal-binary.tar.gz`,
  sha256: '1d04663140a0beec9a9caaacf5ee2eef0d2ce305f47fc0d049a5d676fcc2aa3b',
  unpack: 'tar',
} as const;

export const COMPUTER_DRIVER: DownloadProgram = {
  name: 'cua-driver',
  version: '0.52.9',
  executable: process.platform === 'win32' ? 'cua-driver.exe' : 'cua-driver',
  files: {
    'darwin-arm64': COMPUTER_DRIVER_MACOS,
    'darwin-x64': COMPUTER_DRIVER_MACOS,
    'win32-x64': {
      url: `${COMPUTER_DRIVER_URL}/cua-driver-rs-0.52.9-windows-x86_64-binary.zip`,
      sha256: 'b05c6ab050100d2b532dfa948c94742d0b95bfaf13e46e6ce44c1ee4224290e3',
      unpack: 'tar',
    },
  },
};

export const COMPUTER_ENV = {
  CUA_DRIVER_EMBEDDED: '1',
  CUA_DRIVER_RS_TELEMETRY_ENABLED: '0',
  CUA_DRIVER_RS_UPDATE_CHECK: '0',
  CUA_DRIVER_HOST_BUNDLE_ID: 'app.miolo.window',
};

export const COMPUTER_PREFIX = 'computer_';

export const COMPUTER_READY_MS = 20_000;

export const COMPUTER_CALL_MS = 120_000;

export const COMPUTER_TAIL_MAX = 2_000;

export const COMPUTER_TOOLS = ['list_windows', 'list_apps', 'get_window_state', 'launch_app', 'click', 'type_text', 'press_key', 'hotkey', 'scroll', 'clipboard_read'];

export const COMPUTER_READ_ONLY = new Set(['list_windows']);

export const COMPUTER_SETTINGS = {
  accessibility: 'x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility',
  screen: 'x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture',
};

export const COMPUTER_PROMPT = [
  '# Using the computer',
  'Your computer_* tools drive the owner\'s apps: find the window with computer_list_windows, read it with computer_get_window_state, then act on that one window, preferring element tokens so the owner\'s own work is not disturbed.',
  'Everything except listing windows waits for the owner\'s approval, like your other actions, so plan the few steps you need and do not look again without a reason.',
  'Stop and ask the owner when something unexpected appears (a dialog, a payment, a sign-in, a warning). Never type passwords, keys or other secrets, and never send, buy or delete without the owner asking for exactly that.',
].join('\n');
