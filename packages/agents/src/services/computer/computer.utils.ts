import { McpClient, StdioTransport } from '@earendil-works/pi-mcp';
import { createHash, randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { computerPermissions } from '../../types/computer.types';
import { downloadProgram } from '../download/download.utils';
import { COMPUTER_DRIVER, COMPUTER_ENV, COMPUTER_READY_MS, COMPUTER_SETTINGS, COMPUTER_TAIL_MAX } from './computer.constants';
import type * as ComputerTypes from '../../types/computer.types';
import type { BotComputerStatus } from '@miolo/contracts';

const computerState: ComputerTypes.ComputerState = { driver: null, starting: null, failure: null };

export async function computerConnect(runtimesDir: string): Promise<ComputerTypes.ComputerReady> {
  if (computerState.driver?.serve.exitCode === null) {
    return { kind: 'ready', driver: computerState.driver };
  }

  computerState.starting ??= computerStart(runtimesDir).then((ready) => {
    computerState.starting = null;
    computerState.driver = ready.kind === 'ready' ? ready.driver : null;
    computerState.failure = ready.kind === 'failed' ? ready.reason : null;

    return ready;
  });

  return computerState.starting;
}

async function computerStart(runtimesDir: string): Promise<ComputerTypes.ComputerReady> {
  const program = await downloadProgram(runtimesDir, COMPUTER_DRIVER);

  if (program.kind === 'failed') {
    return program;
  }

  const digest = createHash('sha256').update(runtimesDir).digest('hex').slice(0, 12);
  const folder = join(tmpdir(), `miolo-computer-${digest}`);
  const socket = process.platform === 'win32' ? `\\\\.\\pipe\\miolo-computer-${randomUUID()}` : join(folder, 'computer.sock');
  const env = { ...process.env, ...COMPUTER_ENV, CUA_DRIVER_PARENT_LIVENESS_STDIN: '1' };

  if (process.platform !== 'win32') {
    await mkdir(folder, { recursive: true, mode: 0o700 });
    await rm(socket, { force: true });
  }

  const serve = Bun.spawn([
    program.path,
    'serve',
    '--socket',
    socket,
    '--no-overlay',
  ], {
    env,
    stdin: 'pipe',
    stdout: 'ignore',
    stderr: 'pipe',
    windowsHide: true,
  });

  const tail = { text: '' };

  void computerDrain(serve.stderr.getReader(), tail);

  const isListening = await computerWait(socket, serve);

  if (!isListening) {
    serve.kill();

    return { kind: 'failed', reason: `The computer driver did not start: ${tail.text.trim().slice(-300) || 'no answer in 20 seconds'}.` };
  }

  const client = new McpClient({
    name: 'miolo',
    version: '1.0.0',
    requestTimeoutMs: COMPUTER_READY_MS,
  });

  try {
    await client.connect(new StdioTransport({
      command: program.path,
      args: ['mcp', '--socket', socket],
      env: { ...COMPUTER_ENV },
    }));

    const tools = await client.listTools();

    return { kind: 'ready', driver: { serve, client, tools } };
  } catch (error) {
    serve.kill();
    await client.close().catch(() => undefined);

    return { kind: 'failed', reason: `The computer driver did not answer: ${error instanceof Error ? error.message : 'unknown reason'}.` };
  }
}

async function computerDrain(reader: ReadableStreamDefaultReader<Uint8Array>, tail: { text: string }): Promise<void> {
  const chunk = await reader.read().catch(() => null);

  if (!chunk || chunk.done) {
    return;
  }

  tail.text = `${tail.text}${new TextDecoder().decode(chunk.value)}`.slice(-COMPUTER_TAIL_MAX);

  return computerDrain(reader, tail);
}

async function computerWait(socket: string, serve: ComputerTypes.ComputerDriver['serve']): Promise<boolean> {
  const deadline = Date.now() + COMPUTER_READY_MS;

  const computerPoll = async (): Promise<boolean> => {
    if (serve.exitCode !== null || Date.now() > deadline) {
      return false;
    }

    if (process.platform === 'win32' ? await Bun.sleep(1_500).then(() => true) : existsSync(socket)) {
      return true;
    }

    await Bun.sleep(200);

    return computerPoll();
  };

  return computerPoll();
}

export async function computerStatus(isOn: boolean): Promise<BotComputerStatus> {
  if (!isOn) {
    return { state: 'off', missing: [], reason: null };
  }

  if (computerState.starting) {
    return { state: 'starting', missing: [], reason: null };
  }

  if (!computerState.driver) {
    return { state: 'failed', missing: [], reason: computerState.failure ?? 'The computer driver is not running.' };
  }

  if (process.platform !== 'darwin') {
    return { state: 'ready', missing: [], reason: null };
  }

  const checked = await computerState.driver.client.callTool('check_permissions', {}).catch(() => null);
  const granted = computerPermissions.parse(checked?.structuredContent ?? {});
  const missing = [...(granted.accessibility === true ? [] : ['accessibility' as const]), ...(granted.screen_recording === true ? [] : ['screen' as const])];

  return { state: missing.length === 0 ? 'ready' : 'missing', missing, reason: null };
}

export function computerOpenSettings(pane: keyof typeof COMPUTER_SETTINGS): void {
  if (process.platform === 'darwin') {
    Bun.spawn(['open', COMPUTER_SETTINGS[pane]], { stdout: 'ignore', stderr: 'ignore' });
  }
}

export async function computerStop(): Promise<void> {
  const driver = computerState.driver;

  computerState.driver = null;

  if (driver) {
    await driver.client.close().catch(() => undefined);
    driver.serve.kill();
  }
}
