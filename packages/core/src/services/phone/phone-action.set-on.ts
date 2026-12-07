import { PHONE_PORTS } from './phone.constants';
import { phoneCli, phoneRun, phoneServeOwners, phoneWrite } from './phone.utils';
import type { PhoneContext } from '../../types/phone.types';
import type { PhoneOnInput } from '@miolo/contracts';

export async function phoneActionSetOn(context: PhoneContext, { isOn }: PhoneOnInput): Promise<void> {
  const { deps, state } = context;
  const cli = phoneCli();
  const target = `http://127.0.0.1:${deps.port()}`;
  const owners = cli ? await phoneServeOwners(cli, [target, ...(state.file.proxy ? [state.file.proxy] : [])]) : null;

  if (!isOn) {
    const { httpsPort } = state.file;

    if (cli && httpsPort && owners?.(httpsPort) === 'miolo') {
      await phoneRun(cli, ['serve', `--https=${httpsPort}`, 'off']);
    }

    for (const device of state.file.devices) {
      deps.onRemoved(device.keyHash);
    }

    state.file = { ...state.file, isOn: false };
    state.isServed = false;
    state.problem = null;
    state.problemLink = null;
    phoneWrite(deps.dataDir, state.file);

    return;
  }

  state.problemLink = null;

  if (!cli || !owners) {
    state.isServed = false;
    state.problem = cli
      ? 'Miolo could not read what Tailscale already serves on this computer, so it changed nothing. Check that Tailscale is running and try again.'
      : 'Tailscale is not installed on this computer.';

    return;
  }

  const httpsPort = state.file.httpsPort ?? PHONE_PORTS.find((port) => owners(port) !== 'other') ?? null;

  if (httpsPort === null || owners(httpsPort) === 'other') {
    state.isServed = false;
    state.problem = httpsPort === null
      ? 'Tailscale already serves something else on ports 443 and 8443 of this computer. Free one of them and try again.'
      : `Tailscale now serves something else on port ${httpsPort} of this computer, so Miolo left it alone. Free that port and try again.`;

    return;
  }

  const run = await phoneRun(cli, ['serve', '--bg', `--https=${httpsPort}`, target]);

  if (!run.isOk) {
    state.isServed = false;
    state.problem = run.link
      ? 'Tailscale needs HTTPS turned on for your network, once. Open the link, turn it on, then press Connect a phone again.'
      : run.out;
    state.problemLink = run.link;

    return;
  }

  state.file = { ...state.file, isOn: true, httpsPort, proxy: target };
  state.isServed = true;
  state.problem = null;
  phoneWrite(deps.dataDir, state.file);
}
