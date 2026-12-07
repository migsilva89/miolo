import { createHash, randomUUID } from 'node:crypto';
import { createReadStream, createWriteStream, existsSync } from 'node:fs';
import { chmod, mkdir, rename, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { createGunzip } from 'node:zlib';
import type * as DownloadTypes from '../../types/download.types';

const downloadRunning = new Map<string, Promise<DownloadTypes.DownloadReady>>();

function downloadTarget(): DownloadTypes.DownloadTarget | null {
  const key = `${process.platform}-${process.arch}`;

  return key === 'darwin-arm64' || key === 'darwin-x64' || key === 'win32-x64' ? key : null;
}

export async function downloadProgram(root: string, program: DownloadTypes.DownloadProgram): Promise<DownloadTypes.DownloadReady> {
  const target = downloadTarget();
  const file = target ? program.files[target] : undefined;

  if (!file) {
    return { kind: 'failed', reason: `${program.name} has no build for this computer (${process.platform} ${process.arch}).` };
  }

  const folder = join(root, program.name, program.version);
  const path = join(folder, program.executable);

  if (existsSync(path)) {
    return { kind: 'ready', path, isNew: false };
  }

  const running = downloadRunning.get(path) ?? downloadInstall(folder, path, program, file).finally(() => downloadRunning.delete(path));

  downloadRunning.set(path, running);

  return running;
}

async function downloadInstall(
  folder: string,
  path: string,
  program: DownloadTypes.DownloadProgram,
  file: DownloadTypes.DownloadFile,
): Promise<DownloadTypes.DownloadReady> {
  const staging = `${folder}.download-${randomUUID()}`;

  try {
    const response = await fetch(file.url, { signal: AbortSignal.timeout(5 * 60_000) });

    if (!response.ok || !response.body) {
      return { kind: 'failed', reason: `Downloading ${program.name} answered ${response.status}.` };
    }

    await mkdir(staging, { recursive: true });

    const downloaded = join(staging, file.url.endsWith('.zip') ? 'download.zip' : 'download');
    const sha256 = await downloadSave(response, downloaded);

    if (sha256 !== file.sha256) {
      return { kind: 'failed', reason: `The downloaded ${program.name} did not match its checksum, so it was not installed.` };
    }

    const executable = join(staging, program.executable);

    if (file.unpack === 'tar') {
      const untar = Bun.spawn(['tar', '-xf', downloaded, '-C', staging], {
        stdout: 'ignore',
        stderr: 'pipe',
        windowsHide: true,
      });

      if (await untar.exited !== 0) {
        return { kind: 'failed', reason: `${program.name} could not be unpacked: ${(await new Response(untar.stderr).text()).trim()}` };
      }

      await rm(downloaded, { force: true });
    } else if (file.unpack === 'gunzip') {
      await pipeline(createReadStream(downloaded), createGunzip(), createWriteStream(executable));
      await rm(downloaded, { force: true });
    } else {
      await rename(downloaded, executable);
    }

    if (process.platform !== 'win32') {
      await chmod(join(staging, program.executable), 0o755);
    }

    await rm(folder, { recursive: true, force: true });
    await rename(staging, folder);

    return { kind: 'ready', path, isNew: true };
  } catch (error) {
    return { kind: 'failed', reason: `${program.name} could not be installed: ${error instanceof Error ? error.message : 'the download failed'}.` };
  } finally {
    await rm(staging, { recursive: true, force: true }).catch(() => undefined);
  }
}

async function downloadSave(response: Response, path: string): Promise<string> {
  const hash = createHash('sha256');
  const writer = Bun.file(path).writer();
  const reader = response.body?.getReader();

  const downloadPump = async (): Promise<void> => {
    const chunk = await reader?.read();

    if (!chunk || chunk.done) {
      return;
    }

    hash.update(chunk.value);
    await writer.write(chunk.value);

    return downloadPump();
  };

  await downloadPump();
  await writer.end();

  return hash.digest('hex');
}
