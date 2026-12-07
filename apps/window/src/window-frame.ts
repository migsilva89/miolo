import { SYSTEM_WINDOW_FILE, systemWindowFile } from '@miolo/contracts';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathDataDir } from '@miolo/core/window';
import type { SystemWindowFile, SystemWindowFrame } from '@miolo/contracts';

export const WINDOW_FRAME_SAVE_MS = 500;

const WINDOW_FRAME_MIN_VISIBLE = 0.9;

async function windowFrameRead(): Promise<SystemWindowFile | null> {
  const text = await readFile(join(pathDataDir(), SYSTEM_WINDOW_FILE), 'utf8').catch(() => null);

  if (text === null) {
    return null;
  }

  try {
    return systemWindowFile.safeParse(JSON.parse(text)).data ?? null;
  } catch {
    return null;
  }
}

export async function windowFileMerge(patch: Partial<SystemWindowFile>): Promise<void> {
  const current = await windowFrameRead();
  const file: SystemWindowFile = { webData: current?.webData ?? [], frame: current?.frame, ...patch };

  await mkdir(pathDataDir(), { recursive: true });
  await writeFile(join(pathDataDir(), SYSTEM_WINDOW_FILE), JSON.stringify(file));
}

export function windowFrameFits(frame: SystemWindowFrame, areas: SystemWindowFrame[]): boolean {
  return areas.some((area) => {
    const width = Math.min(frame.x + frame.width, area.x + area.width) - Math.max(frame.x, area.x);
    const height = Math.min(frame.y + frame.height, area.y + area.height) - Math.max(frame.y, area.y);

    return width >= frame.width * WINDOW_FRAME_MIN_VISIBLE && height >= frame.height * WINDOW_FRAME_MIN_VISIBLE;
  });
}

export async function windowFrameSaved(): Promise<SystemWindowFrame | null> {
  return (await windowFrameRead())?.frame ?? null;
}
