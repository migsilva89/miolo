export const SCREEN_LIST_TOOL = 'screen_list';

export const SCREEN_CAPTURE_TOOL = 'screen_capture';

export const SCREEN_SIDE_MAX = 2048;

export const SCREEN_WINDOWS_MAX = 100;

const SCREEN_MACOS_SETTINGS = 'x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture';

export const SCREEN_MACOS_DENIED = 'macOS has not given Miolo the Screen Recording permission, so the picture would show only the desktop. '
  + 'Tell the owner: System Settings → Privacy & Security → Screen & System Audio Recording, switch on Miolo (or "bun" when Miolo started with the computer), then quit and reopen Miolo. '
  + `The page opens with ${SCREEN_MACOS_SETTINGS}.`;

export const SCREEN_PROMPT = 'To see what is on the owner\'s screen, call screen_list, then screen_capture with a display or window id. Every capture asks the owner first; ask for one window rather than the whole screen when you can.';
