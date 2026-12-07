import { Errors, errorsReason } from '@miolo/errors';
import { mkdtemp, readdir, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, isAbsolute, join, resolve } from 'node:path';
import { videoDetails, videoInfo, videoToolInput } from '../../types/video.types';
import { ATTACHMENT_FILES } from '../attachment/attachment.constants';
import { downloadProgram } from '../download/download.utils';
import { netResolve } from '../net/net.utils';
import * as VideoConstants from './video.constants';
import type * as VideoTypes from '../../types/video.types';

const videoQueue = { tail: Promise.resolve() };

function videoKillTree(child: Bun.Subprocess) {
  try {
    if (process.platform !== 'win32') {
      process.kill(-child.pid, 'SIGKILL');
      return;
    }

    Bun.spawn(['taskkill', '/T', '/F', '/PID', String(child.pid)], { windowsHide: true, stdio: ['ignore', 'ignore', 'ignore'] });
  } catch {
    child.kill('SIGKILL');
  }
}

async function videoRun(program: string, args: string[], cwd: string, signal: AbortSignal, limit = VideoConstants.VIDEO_RUN_MS) {
  signal.throwIfAborted();
  if (!Number.isFinite(limit) || limit <= 0) {
    throw new Errors.INTERNAL_ERROR({ internal: `${basename(program)} took too long.` });
  }

  const timeout = AbortSignal.timeout(Math.ceil(limit));

  const child = Bun.spawn([program, ...args], { ...VideoConstants.VIDEO_SPAWN, cwd });

  const ended = Promise.all([
    child.exited, new Response(child.stdout).text(), new Response(child.stderr).text(),
  ]);

  const done = new AbortController();

  const stopped = new Promise<null>((give) => {
    const videoStop = () => {
      videoKillTree(child);
      setTimeout(give, VideoConstants.VIDEO_KILL_WAIT_MS, null);
    };

    timeout.addEventListener('abort', videoStop, { signal: done.signal });
    signal.addEventListener('abort', videoStop, { signal: done.signal });
  });

  ended.catch(() => undefined);
  try {
    const result = await Promise.race([ended, stopped]);

    signal.throwIfAborted();
    if (timeout.aborted || !result) {
      throw new Errors.INTERNAL_ERROR({ internal: `${basename(program)} took too long.` });
    }

    return { code: result[0], output: result[1], error: result[2] };
  } finally {
    done.abort();
  }
}

function videoTimestamp(time: string) {
  return time.split(':').reduce((seconds, part) => seconds * 60 + Number(part), 0);
}

function videoDecode(text: string) {
  return text.replace(/&(?:([a-z][a-z\d]*)|#(\d+)|#x([\da-f]+));/giu, (entity, name?: string, decimal?: string, hex?: string) => {
    if (name) {
      return VideoConstants.VIDEO_ENTITIES.get(name.toLowerCase()) ?? entity;
    }

    const code = decimal ? Number(decimal) : Number.parseInt(hex ?? '', 16);

    return code > 0 && code <= 0x10FFFF ? String.fromCodePoint(code) : entity;
  });
}

function videoTranscript(vtt: string, automatic: boolean): VideoTypes.VideoTranscript | null {
  const lines: VideoTypes.VideoTranscript['captions'] = [];
  let note: string | null = null;
  let seconds: number | null = null;
  let previousLine = '';
  let length = 0;

  for (const line of vtt.split(/\r\n|\r|\n/u)) {
    if (line === '') {
      seconds = null;
      continue;
    }

    const trimmed = line.trim();
    const timing = /^((?:\d+:)?\d+:\d+(?:[.,]\d+)?)\s*-->/u.exec(trimmed);

    if (timing) {
      seconds = Math.floor(videoTimestamp(timing[1].replace(',', '.')) / 60) * 60;
      continue;
    }

    const words = videoDecode(trimmed.replace(/<[^>]*>/gu, '')).replace(/\s+/gu, ' ').trim();

    if (seconds === null || !words || (automatic && previousLine === words)) {
      continue;
    }
    previousLine = words;
    const last = lines.at(-1);

    if (last && last.atSecond !== seconds && length >= VideoConstants.VIDEO_TRANSCRIPT_CHARS) {
      const minutes = last.atSecond / 60 + 1;
      note = `Captions are given only for the first ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}.`;
      break;
    }

    if (last?.atSecond === seconds) {
      last.words += ` ${words}`;
      length++;
    } else {
      lines.push({ atSecond: seconds, words });
    }
    length += words.length;
  }

  return lines.length ? { captions: lines, note } : null;
}

function videoNonempty(value: string | null | undefined) {
  return value === '' ? undefined : value;
}

function videoSeconds(value: number | null | undefined) {
  return value === null || value === undefined ? null : Math.round(value);
}

function videoCaptions(details: VideoTypes.VideoDetails) {
  const videoAvailable = (tracks: VideoTypes.VideoDetails['subtitles']) =>
    Object.keys(tracks ?? {}).filter((key) => key.toLowerCase() !== 'live_chat' && tracks?.[key]?.length);

  const human = videoAvailable(details.subtitles);
  const automatic = videoAvailable(details.automatic_captions);

  const videoMatches = (keys: string[], language: string) => [
    ...keys.filter((key) => key.toLowerCase() === language),
    ...keys.filter((key) => key.toLowerCase() !== language && key.toLowerCase().split('-')[0] === language.split('-')[0]),
  ];

  const language = details.language?.toLowerCase();
  const fallback = human.length === 1 ? human : videoMatches(human, 'en');

  const ranks: VideoTypes.VideoCaptionPick[][] = [
    (language ? videoMatches(human, language) : []).map((key) => ({ lang: key, isAuto: false })),
    automatic.filter((key) => key.toLowerCase().endsWith('-orig')).map((key) => ({ lang: key, isAuto: true })),
    (language ? videoMatches(automatic, language) : []).map((key) => ({ lang: key, isAuto: true })),
    (language ? [] : fallback).map((key) => ({ lang: key, isAuto: false })),
  ];

  const videoNeedsConversion = (track: VideoTypes.VideoCaptionPick) =>
    (track.isAuto ? details.automatic_captions : details.subtitles)?.[track.lang]?.some((entry) => entry.ext?.toLowerCase() === 'vtt') ? 0 : 1;

  const tracks = [...ranks.flat().filter((track) => !videoNeedsConversion(track)), ...ranks.flat().filter(videoNeedsConversion)];

  return tracks.filter((track, index) => tracks.findIndex((other) => other.lang === track.lang && other.isAuto === track.isAuto) === index);
}

function videoFormatRank(format: VideoTypes.VideoFormat) {
  const height = format.height ?? Number.MAX_VALUE;

  return [
    format.acodec === 'none' ? 1 : 0,
    /^https?$/u.test(format.protocol ?? 'https') ? 0 : 1,
    /hevc|hev1|hvc1|h[.]?265/iu.test(format.vcodec ?? '') ? 1 : 0,
    height <= 720 ? -height : height,
    format.tbr ?? format.abr ?? Number.MAX_VALUE,
  ];
}

function videoFormat(details: VideoTypes.VideoDetails) {
  const formats = details.formats?.filter((format) => /^(?:https?|m3u8(?:_native)?)$/u.test(format.protocol ?? 'https')
    && format.ext !== 'mhtml' && format.vcodec !== 'none') ?? [];

  const ranked = formats.map((format) => ({ id: format.format_id, rank: videoFormatRank(format) }))
    .sort((a, b) => a.rank.reduce((order, value, index) => order || value - b.rank[index], 0));

  return ranked[0]?.id;
}

function videoParseDetails(json: string) {
  try {
    const details = videoDetails.parse(JSON.parse(json));
    const info = videoInfo.safeParse(JSON.parse(json));
    const cleaned = info.success ? JSON.stringify(info.data) : json;

    return { details, info: cleaned.length === JSON.stringify(JSON.parse(json)).length ? json : cleaned };
  } catch {
    throw new Errors.INTERNAL_ERROR({ internal: 'The information about the video came back unreadable.' });
  }
}

function videoStripLine(line: string) {
  const reason = line.replace(/^(?:ERROR:\s*)?(?:\[[^\]]+\]\s*)?(?:[\w.-]+:\s+)?/u, '').trim();

  return videoNonempty(reason) ?? line.replace(/^ERROR:/u, '').trim();
}

function videoErrorLine(log: string) {
  const line = log.split(/\r?\n/u).reverse().find((item) => item.startsWith('ERROR:'));

  return line ? { line, reason: videoStripLine(line) } : null;
}

function videoDownloadError(log: string) {
  const error = videoErrorLine(log);

  if (/^ERROR:\s*\[youtube\].*sign in.*confirm.*(?:not a bot|aren.t a bot)/iu.test(error?.line ?? '')) {
    return 'YouTube wants a sign-in to check whether this computer is a bot. Open the page in your browser.';
  }

  return error ? `Miolo could not get the video. ${error.reason}` : `The video link failed. ${log.trim().slice(0, 500)}`;
}

function videoOrdered(progress: VideoTypes.VideoProgress) {
  return [...progress.stills].sort((a, b) => a.index - b.index).map((still) => still.image);
}

async function videoStills(path: string, duration: number | null, progress: VideoTypes.VideoProgress, folder: string, ffmpeg: string, signal: AbortSignal) {
  const { brief, wanted } = progress;
  const attempts = duration ? wanted : Math.min(wanted, 1);

  const videoCapture = async (index: number) => {
    const seconds = duration ? (index + 0.5) * duration / wanted : 0;
    const file = join(folder, `frame-${index}.jpg`);

    const capture = await videoRun(ffmpeg, ['-v', 'error', '-ss', String(seconds), '-i', path, '-frames:v', '1',
      '-vf', 'scale=768:768:force_original_aspect_ratio=decrease', '-q:v', '3', file], folder, signal);

    const jpeg = Bun.file(file);

    if (capture.code === 0 && jpeg.size > 0) {
      progress.stills.push({ index, image: { atSecond: Math.round(seconds), jpeg: Buffer.from(await jpeg.arrayBuffer()).toString('base64') } });
    }
  };

  await Promise.all(Array.from({ length: attempts }, (_, index) => videoCapture(index).catch(() => signal.throwIfAborted())));
  const images = videoOrdered(progress);

  brief.stillsAtSecond = images.map((image) => image.atSecond);
  brief.notes.stills = null;
  if (!images.length) {
    brief.notes.stills = 'The video has no readable picture.';
  } else if (!duration) {
    brief.notes.stills = 'The length is unknown, so only the first still was taken.';
  } else if (images.length < attempts) {
    brief.notes.stills = `${attempts - images.length} of ${attempts} stills could not be taken.`;
  }
}

async function videoRemoteCaptions(details: VideoTypes.VideoDetails, ytDlp: VideoTypes.VideoYtDlp, cached: string[], folder: string,
  brief: VideoTypes.VideoBrief, signal: AbortSignal) {
  const tracks = videoCaptions(details);
  const until = performance.now() + VideoConstants.VIDEO_CALL_MS / VideoConstants.VIDEO_CAPTION_SHARE;
  const phase = { expired: false };

  const videoCaptionFile = async (track: VideoTypes.VideoCaptionPick, index: number, limit: number) => {
    const prefix = `captions-${index}.`;

    await ytDlp([...cached, track.isAuto ? '--write-auto-subs' : '--write-subs', '--sub-langs', `^${track.lang.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')}$`,
      '--sub-format', 'vtt/best', '--convert-subs', 'vtt', '-o', `${prefix}%(ext)s`], limit).catch(() => signal.throwIfAborted());

    const names = (await readdir(folder)).filter((name) => name.startsWith(prefix)).sort((a, b) => Number(b.endsWith('.vtt')) - Number(a.endsWith('.vtt')));
    const texts = await Promise.all(names.map((name) => Bun.file(join(folder, name)).text().catch(() => '')));

    return texts.map((text) => videoTranscript(text, track.isAuto)).find(Boolean) ?? null;
  };

  const videoTryCaptions = async (index: number): Promise<VideoTypes.VideoTranscript | null> => {
    const left = until - performance.now();

    phase.expired = index < tracks.length && left <= 0;

    return index < tracks.length && left > 0
      ? (await videoCaptionFile(tracks[index], index, Math.min(VideoConstants.VIDEO_RUN_MS, left))) ?? videoTryCaptions(index + 1) : null;
  };

  const captions = await videoTryCaptions(0);

  brief.captions = captions?.captions ?? [];
  brief.notes.captions = captions?.note ?? null;
  if (!tracks.length) {
    brief.notes.captions = 'The video has no captions. Its sound is not transcribed.';
  } else if (!captions) {
    brief.notes.captions = phase.expired ? 'The captions took too long, so they were skipped.' : 'The captions could not be read.';
  }
}

async function videoRemote(url: string, downloader: string, ffmpeg: string | null, folder: string, progress: VideoTypes.VideoProgress, signal: AbortSignal) {
  const { brief } = progress;
  const tools = ['--ignore-config', '--no-warnings', '--no-playlist', '--no-progress', '--js-runtimes', `bun:${process.execPath}`];

  const videoYtDlp = (args: string[], limit?: number) =>
    videoRun(downloader, [...tools, ...(ffmpeg ? ['--ffmpeg-location', ffmpeg] : []), ...args], folder, signal, limit);

  const detailsRun = await videoYtDlp(['--dump-single-json', '--flat-playlist', '--playlist-end', '1', '--', url]);

  if (detailsRun.code) {
    throw new Errors.INTERNAL_ERROR({ internal: videoDownloadError(videoNonempty(detailsRun.error) ?? detailsRun.output) });
  }

  const { details, info } = videoParseDetails(detailsRun.output);

  if (details._type === 'playlist') {
    throw new Errors.INTERNAL_ERROR({ internal: 'Give the link of a single video.' });
  }
  brief.about.name = videoNonempty(details.title) ?? videoNonempty(details.fulltitle) ?? null;
  brief.about.channel = videoNonempty(details.uploader) ?? videoNonempty(details.channel) ?? null;
  brief.about.link = videoNonempty(details.webpage_url) ?? url;
  brief.about.pageText = videoNonempty(details.description?.trim().slice(0, 4000)) ?? null;
  brief.about.lengthSeconds = videoSeconds(details.duration);
  const date = /^(\d{4})(\d{2})(\d{2})$/u.exec(details.upload_date ?? '');

  brief.about.publishedOn = date ? `${date[1]}-${date[2]}-${date[3]}` : null;
  progress.ready = true;

  const cached = ['--load-info-json', join(folder, 'video.info.json')];
  await Bun.write(cached[1], info);

  await videoRemoteCaptions(details, videoYtDlp, [...cached, '--skip-download'], folder, brief, signal);

  if (!progress.wanted || !ffmpeg) {
    return { path: undefined, duration: details.duration ?? null };
  }

  const selected = videoFormat(details);

  const download = await videoYtDlp([...cached, ...(selected ? ['-f', selected] : []), '--max-filesize', '500M',
    '--no-part', '--no-mtime', '-o', 'picture.%(ext)s'], VideoConstants.VIDEO_DOWNLOAD_MS);

  const file = (await readdir(folder)).find((name) => /^picture\.[a-z0-9]+$/iu.test(name));

  const reason = (videoErrorLine(download.error)?.reason ?? videoErrorLine(download.output)?.reason ?? videoStripLine(download.error.trim().split(/\r?\n/u).at(-1) ?? ''))
    .slice(0, VideoConstants.VIDEO_NOTE_CHARS);

  if (download.code) {
    brief.notes.stills = `The video could not be downloaded, so no stills were taken.${reason ? ` ${reason}` : ''}`;
  } else if (!file) {
    brief.notes.stills = 'The video exceeds 500 MB or the site supplied no video file.';
  }

  return { path: !download.code && file ? join(folder, file) : undefined, duration: details.duration ?? null };
}

async function videoProbe(ffmpeg: string, path: string, folder: string, signal: AbortSignal) {
  const probe = await videoRun(ffmpeg, ['-hide_banner', '-i', path], folder, signal).catch(() => {
    signal.throwIfAborted();
    return null;
  });

  const time = probe && /Duration:\s*(\d+:\d+:\d+(?:\.\d+)?)/u.exec(probe.error)?.[1];

  return probe ? { duration: time ? videoTimestamp(time) : null, subtitles: /Stream #.*: Subtitle:/u.test(probe.error) } : null;
}

async function videoLocal(path: string, ffmpeg: string, folder: string, progress: VideoTypes.VideoProgress, signal: AbortSignal) {
  const { brief } = progress;

  brief.about.name = basename(path);
  progress.ready = true;

  const probe = await videoProbe(ffmpeg, path, folder, signal);

  brief.about.lengthSeconds = videoSeconds(probe?.duration);
  if (!probe) {
    brief.notes.captions = 'The file could not be measured, so its subtitles were not read.';
  } else if (probe.subtitles) {
    const subs = await videoRun(ffmpeg, ['-v', 'error', '-i', path, '-map', '0:s:0', '-f', 'webvtt', 'pipe:1'], folder, signal).catch(() => {
      signal.throwIfAborted();
      return null;
    });

    const captions = subs?.code === 0 ? videoTranscript(subs.output, false) : null;

    brief.captions = captions?.captions ?? [];
    brief.notes.captions = captions ? captions.note : 'The captions could not be read.';
  } else {
    brief.notes.captions = 'The file has no subtitles. Its sound is not transcribed.';
  }

  return probe?.duration ?? null;
}

async function videoFindFile(deps: VideoTypes.VideoDeps, given: string) {
  const candidates = isAbsolute(given) ? [given] : [resolve(deps.dir, given), resolve(deps.dir, ATTACHMENT_FILES, given)];
  const files = await Promise.all(candidates.map((candidate) => stat(candidate).then((info) => info.isFile(), () => false)));
  const path = candidates.find((_, index) => files[index]);

  if (!path) {
    throw new Errors.INTERNAL_ERROR({ internal: `Video file not found: ${given}` });
  }

  return path;
}

async function videoCheckLink(given: string) {
  const url = URL.parse(given);

  if (!url || !['http:', 'https:'].includes(url.protocol)) {
    throw new Errors.INTERNAL_ERROR({ internal: 'Give an HTTP or HTTPS video link.' });
  }

  const host = await netResolve(url.hostname);

  if (host.kind !== 'public') {
    throw new Errors.INTERNAL_ERROR({ internal: host.kind === 'local' ? 'Videos on this computer or local network cannot be opened by link.' : host.reason });
  }
}

async function videoReadInput(deps: VideoTypes.VideoDeps, request: VideoTypes.VideoToolInput, progress: VideoTypes.VideoProgress, signal: AbortSignal) {
  const input = videoToolInput.parse(request);

  if (Boolean(input.url) === Boolean(input.path)) {
    throw new Errors.INTERNAL_ERROR({ internal: 'Give one video link or one file path.' });
  }

  const file = input.path ? await videoFindFile(deps, input.path) : undefined;

  if (input.url) {
    await videoCheckLink(input.url);
  }

  const videoProgram = async (spec: typeof VideoConstants.VIDEO_FFMPEG) => {
    const result = await downloadProgram(deps.runtimesDir, spec);

    signal.throwIfAborted();
    if (result.kind === 'failed') {
      throw new Errors.INTERNAL_ERROR({ internal: result.reason });
    }
    progress.brief.addedPrograms.push(...(result.isNew ? [spec.name] : []));

    return resolve(result.path);
  };

  const ffmpeg = await videoProgram(VideoConstants.VIDEO_FFMPEG).catch((error: unknown) => {
    if (!input.url || signal.aborted) {
      throw error;
    }
    progress.brief.notes.stills = input.frames ? 'ffmpeg could not be installed, so no stills were taken.' : null;

    return null;
  });

  const downloader = input.url ? await videoProgram(VideoConstants.VIDEO_YT_DLP) : null;
  const folder = await mkdtemp(join(tmpdir(), 'miolo-video-'));

  try {
    const local = file && ffmpeg ? { path: file, duration: await videoLocal(file, ffmpeg, folder, progress, signal) } : null;
    const remote = downloader && input.url ? await videoRemote(input.url, downloader, ffmpeg, folder, progress, signal) : null;
    const { path, duration } = local ?? remote ?? { path: undefined, duration: null };
    const measured = !duration && path && remote && ffmpeg ? (await videoProbe(ffmpeg, path, folder, signal))?.duration ?? null : duration;

    progress.brief.about.lengthSeconds = videoSeconds(measured);
    if (path && ffmpeg && input.frames) {
      await videoStills(path, measured, progress, folder, ffmpeg, signal);
    }
  } finally {
    await rm(folder, VideoConstants.VIDEO_CLEANUP).catch(() => undefined);
  }
}

function videoPartial(progress: VideoTypes.VideoProgress, why: string, failure = why): VideoTypes.VideoResult {
  if (!progress.ready) {
    return { kind: 'failed', reason: failure };
  }

  const brief = structuredClone(progress.brief);
  const images = videoOrdered(progress);

  if (!brief.captions.length && brief.notes.captions === null) {
    brief.notes.captions = `The captions were not read: ${why}`;
  }

  if (progress.wanted && brief.notes.stills === null && !brief.stillsAtSecond.length) {
    brief.stillsAtSecond = images.map((image) => image.atSecond);
    brief.notes.stills = images.length ? `Only ${images.length} stills were taken: ${why}` : `No stills were taken: ${why}`;
  }

  return { kind: 'read', brief, images };
}

async function videoTurn(deps: VideoTypes.VideoDeps, input: VideoTypes.VideoToolInput): Promise<VideoTypes.VideoResult> {
  const controller = new AbortController();
  const progress: VideoTypes.VideoProgress = { brief: structuredClone(VideoConstants.VIDEO_EMPTY_BRIEF), stills: [], wanted: input.frames, ready: false };
  let timer: ReturnType<typeof setTimeout> | undefined;

  const cut = new Promise<VideoTypes.VideoResult>((give) => {
    timer = setTimeout(() => {
      controller.abort();
      give(videoPartial(progress, 'the read was cut short after 15 minutes.', 'Reading the video took too long.'));
    }, VideoConstants.VIDEO_CALL_MS);
  });

  const work = videoReadInput(deps, input, progress, controller.signal)
    .then((): VideoTypes.VideoResult => ({ kind: 'read', brief: progress.brief, images: videoOrdered(progress) }))
    .catch((error: unknown) => videoPartial(progress, errorsReason(error)));

  try {
    return await Promise.race([work, cut]);
  } finally {
    clearTimeout(timer);
  }
}

export function videoRead(deps: VideoTypes.VideoDeps, input: VideoTypes.VideoToolInput): Promise<VideoTypes.VideoResult> {
  const turn = videoQueue.tail.then(() => videoTurn(deps, input));

  videoQueue.tail = turn.then(() => undefined, () => undefined);

  return turn;
}
