import { Type } from 'typebox';
import { z } from 'zod';

export const videoToolInput = z.object({
  url: z.string().trim().min(1).max(2_000).optional().describe('The address of the video or of the page that plays it'),
  path: z.string().trim().min(1).max(1_000).optional().describe('A video file: a path in your folder (such as an attachment the owner sent), or a full path'),
  frames: z.number().int().min(0).max(12).default(6).describe('How many frames to see, spread over the video; 0 for text only'),
}).strict();

export const videoToolParameters = Type.Unsafe<z.input<typeof videoToolInput>>(z.toJSONSchema(videoToolInput, { io: 'input' }));

export type VideoToolInput = z.output<typeof videoToolInput>;

export interface VideoDeps {
  runtimesDir: string;
  dir: string;
}

const videoText = z.string().nullish().catch(null);

const videoNumber = z.union([z.number(), z.string().trim().regex(/^\d+(?:\.\d+)?$/u).transform(Number)])
  .pipe(z.number().finite().nonnegative()).nullish().catch(null);

const videoTrack = z.object({
  ext: videoText,
  url: videoText,
  data: videoText,
}).refine((entry) => [entry.ext, entry.url, entry.data].some(Boolean));

const videoTrackList = z.array(videoTrack.nullable().catch(null)).transform((entries) => entries.filter((entry) => entry !== null)).catch([]);
const videoTracks = z.record(z.string(), videoTrackList).nullish().catch(null);

const videoFormatEntry = z.object({
  format_id: z.string().min(1),
  protocol: videoText,
  ext: videoText,
  vcodec: videoText,
  acodec: videoText,
  height: videoNumber,
  tbr: videoNumber,
  abr: videoNumber,
});

export const videoDetails = z.object({
  _type: videoText,
  title: videoText,
  fulltitle: videoText,
  uploader: videoText,
  channel: videoText,
  webpage_url: videoText,
  duration: videoNumber,
  upload_date: videoText,
  description: videoText,
  language: videoText,
  subtitles: videoTracks,
  automatic_captions: videoTracks,
  formats: z.array(videoFormatEntry.nullable().catch(null)).transform((entries) => entries.filter((entry) => entry !== null)).nullish().catch(null),
});

const videoCaptionEntry = z.looseObject({});

const videoCaptionLists = z.record(z.string(), z.union([
  z.array(z.unknown()).transform((entries) => entries.filter((entry) => videoCaptionEntry.safeParse(entry).success)),
  z.unknown(),
]));

export const videoInfo = z.looseObject({
  subtitles: z.union([videoCaptionLists, z.unknown()]).optional(),
  automatic_captions: z.union([videoCaptionLists, z.unknown()]).optional(),
});

export type VideoDetails = z.infer<typeof videoDetails>;

export type VideoFormat = z.infer<typeof videoFormatEntry>;

export interface VideoBrief {
  about: {
    name: string | null;
    channel: string | null;
    link: string | null;
    lengthSeconds: number | null;
    publishedOn: string | null;
    pageText: string | null;
  };
  captions: { atSecond: number; words: string }[];
  stillsAtSecond: number[];
  notes: { captions: string | null; stills: string | null };
  addedPrograms: string[];
}

export interface VideoStillImage {
  atSecond: number;
  jpeg: string;
}

export interface VideoRunResult {
  code: number;
  output: string;
  error: string;
}

export type VideoYtDlp = (args: string[], limit?: number) => Promise<VideoRunResult>;

export interface VideoStill {
  index: number;
  image: VideoStillImage;
}

export interface VideoProgress {
  brief: VideoBrief;
  stills: VideoStill[];
  wanted: number;
  ready: boolean;
}

export interface VideoCaptionPick {
  lang: string;
  isAuto: boolean;
}

export interface VideoTranscript {
  captions: VideoBrief['captions'];
  note: string | null;
}

export type VideoResult =
  | { kind: 'read'; brief: VideoBrief; images: VideoStillImage[] }
  | { kind: 'failed'; reason: string };
