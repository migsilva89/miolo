import { OUTSIDE_MCP_MODE } from '@miolo/contracts';
import { lockIsAlive, moduleWorkerRun, pathDataDir } from '@miolo/core';
import { serviceCheckoutGone } from './service-checkout';
import { serviceMcp } from './service-mcp';
import { serviceStart } from './service-start';
import { SERVICE_AFTER_POLL_MS, SERVICE_AFTER_WAIT_MS, SERVICE_ROOT, SERVICE_WORKER_FLAG } from './service.constants';

const [, , mode, bundle] = process.argv;

if (mode === SERVICE_WORKER_FLAG && bundle) {
  await moduleWorkerRun(bundle);
} else if (mode === OUTSIDE_MCP_MODE) {
  await serviceMcp(process.argv.slice(3));
} else if (serviceCheckoutGone()) {
  console.error(`Miolo service refuses to start: its checkout ${SERVICE_ROOT} has no package.json`);
  process.exit(1);
} else {
  const after = Number(process.env.MIOLO_AFTER_PID);
  const deadline = Date.now() + SERVICE_AFTER_WAIT_MS;

  const serviceAfter = async (): Promise<void> => {
    if (!lockIsAlive(after) || Date.now() >= deadline) {
      return;
    }

    await Bun.sleep(SERVICE_AFTER_POLL_MS);
    await serviceAfter();
  };

  delete process.env.MIOLO_AFTER_PID;

  Object.keys(process.env).filter((name) => name.startsWith('PASEO_')).forEach((name) => {
    Reflect.deleteProperty(process.env, name);
  });

  await serviceAfter();

  await serviceStart(pathDataDir());

  process.on('unhandledRejection', (reason) => console.error('Unhandled promise rejection:', reason));
  process.on('uncaughtException', (error) => console.error('Uncaught exception:', error));
}
