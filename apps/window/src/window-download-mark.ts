import { execFile } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { promisify } from 'node:util';

const WINDOW_MARK_RADIX = 16;

const WINDOW_MARK_MS = 1000;

// Says a file came from the internet, as every browser does, so the system warns before the first time it runs.
export async function windowDownloadMark(path: string): Promise<void> {
  if (process.platform === 'darwin') {
    const time = Math.floor(Date.now() / WINDOW_MARK_MS).toString(WINDOW_MARK_RADIX);

    await promisify(execFile)('/usr/bin/xattr', ['-w', 'com.apple.quarantine', `0081;${time};Miolo;`, path]);
  }

  if (process.platform === 'win32') {
    await writeFile(`${path}:Zone.Identifier`, '[ZoneTransfer]\r\nZoneId=3\r\n');
  }
}
