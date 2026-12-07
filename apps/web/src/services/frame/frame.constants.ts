export const FRAME_IS_WINDOWS = navigator.userAgent.includes('Windows');

export const FRAME_MIN_MS = FRAME_IS_WINDOWS ? 1000 / 30 : 0;
