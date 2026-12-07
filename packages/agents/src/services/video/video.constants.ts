import type { DownloadProgram } from '../../types/download.types';
import type { VideoBrief } from '../../types/video.types';

export const VIDEO_TOOL = 'video_read';

const VIDEO_YT_DLP_VERSION = '2026.10.26';

const VIDEO_YT_DLP_URL = `https://github.com/yt-dlp/yt-dlp/releases/download/${VIDEO_YT_DLP_VERSION}`;

const VIDEO_YT_DLP_MACOS = { url: `${VIDEO_YT_DLP_URL}/yt-dlp_macos`, sha256: '0f922c15ccc0b83eefa1c8bc9104e434318c4bf16e408e1ee93b7745a6efe0aa', unpack: 'none' } as const;

export const VIDEO_YT_DLP: DownloadProgram = {
  name: 'yt-dlp',
  version: VIDEO_YT_DLP_VERSION,
  executable: process.platform === 'win32' ? 'yt-dlp.exe' : 'yt-dlp',
  files: {
    'darwin-arm64': VIDEO_YT_DLP_MACOS,
    'darwin-x64': VIDEO_YT_DLP_MACOS,
    'win32-x64': { url: `${VIDEO_YT_DLP_URL}/yt-dlp.exe`, sha256: 'f5389d3698ecde4ef06f4e6b1ce0294fe9ac1396228c8990b8d3416d6d177a7d', unpack: 'none' },
  },
};

const VIDEO_FFMPEG_URL = 'https://github.com/eugeneware/ffmpeg-static/releases/download/b6.1.1';

export const VIDEO_FFMPEG: DownloadProgram = {
  name: 'ffmpeg',
  version: '6.1.1',
  executable: process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg',
  files: {
    'darwin-arm64': { url: `${VIDEO_FFMPEG_URL}/ffmpeg-darwin-arm64.gz`, sha256: '8923876afa8db5585022d7860ec7e589af192f441c56793971276d450ed3bbfa', unpack: 'gunzip' },
    'darwin-x64': { url: `${VIDEO_FFMPEG_URL}/ffmpeg-darwin-x64.gz`, sha256: '929b375c1182d956c51f7ac25e0b2b0411fb01f6f407aa15c9758efeb4242106', unpack: 'gunzip' },
    'win32-x64': { url: `${VIDEO_FFMPEG_URL}/ffmpeg-win32-x64.gz`, sha256: '8883a3dffbd0a16cf4ef95206ea05283f78908dbfb118f73c83f4951dcc06d77', unpack: 'gunzip' },
  },
};

export const VIDEO_PROMPT = 'To see a video (a link to YouTube, Vimeo, X or a video file, or a video file in your folder), call video_read: it returns its title, length, captions and up to 12 frames. Ask for more frames only when the first look is not enough.';

export const VIDEO_CALL_MS = 15 * 60_000;
export const VIDEO_RUN_MS = 2 * 60_000;
export const VIDEO_DOWNLOAD_MS = 8 * 60_000;
export const VIDEO_TRANSCRIPT_CHARS = 200_000;
export const VIDEO_CAPTION_SHARE = 3;

export const VIDEO_SPAWN = {
  windowsHide: true,
  detached: process.platform !== 'win32',
  stdin: 'ignore',
  stdout: 'pipe',
  stderr: 'pipe',
} as const;

export const VIDEO_CLEANUP = {
  force: true,
  recursive: true,
  maxRetries: 3,
} as const;

export const VIDEO_KILL_WAIT_MS = 2_000;
export const VIDEO_NOTE_CHARS = 200;

export const VIDEO_EMPTY_BRIEF: VideoBrief = {
  about: { name: null, channel: null, link: null, lengthSeconds: null, publishedOn: null, pageText: null },
  captions: [],
  stillsAtSecond: [],
  notes: { captions: null, stills: null },
  addedPrograms: [],
};

export const VIDEO_ENTITIES = new Map([['amp', '&'], ['lt', '<'], ['gt', '>'], ['quot', '"'], ['apos', "'"], ['nbsp', ' ']]);
