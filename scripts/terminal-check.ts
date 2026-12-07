import { makeTerminalService } from '@miolo/core';

const TERMINAL_CHECK_WAIT_MS = 30_000;

const terminals = makeTerminalService({ folderOf: () => null });

const opened = terminals.actions.open({
  instanceId: 'check',
  cols: 100,
  rows: 30,
});

const watching = new AbortController();
const echoed = Promise.withResolvers<boolean>();
let text = '';

const reading = (async () => {
  for await (const frame of terminals.queries.watch({ terminalId: opened.id, signal: watching.signal })) {
    text += frame.kind === 'exit' ? `[exit ${frame.code}]` : frame.data;

    if (text.includes('miolo-42')) {
      echoed.resolve(true);
    }
  }
})();

const isWindows = process.platform === 'win32';
const command = isWindows ? 'Write-Output ("miolo-" + (6*7))\r' : 'echo miolo-$((6*7))\r';

await Bun.sleep(isWindows ? 6000 : 3000);
terminals.actions.write({ terminalId: opened.id, data: command });

await Promise.race([echoed.promise, Bun.sleep(TERMINAL_CHECK_WAIT_MS)]);

terminals.actions.resize({
  terminalId: opened.id,
  cols: 120,
  rows: 40,
});

const isEchoed = text.includes('miolo-42');
const listed = terminals.queries.list({ instanceId: 'check' });

terminals.actions.closeSpace('check');
watching.abort();
await reading.catch(() => undefined);

console.log(`Terminal check (${process.platform}): opened ${opened.title}, ${listed.length} listed, ${isEchoed ? 'read the echo back' : 'did NOT read the echo'}`);

if (!isEchoed) {
  console.log(text.slice(-2000));
  process.exit(1);
}

process.exit(0);
