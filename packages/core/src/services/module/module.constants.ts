import type { ModulePart } from '../../types/module.types';

export const MODULE_CALL_MS = 30_000;

export const MODULE_TOOL_MS = 120_000;

export const MODULE_DEPS_INSTALL_MS = 180_000;

export const MODULE_BUILD_VERSION = '1';

export const MODULE_SERVICE_PARTS: ModulePart[] = ['settings', 'state', 'notes', 'data', 'tools', 'signin', 'bots', 'choices', 'events'];

export const MODULE_HOSTS_SERVICE = ['zod', '@miolo/contracts', '@miolo/module-kit'];

export const MODULE_HOSTS_VIEW = ['react', 'react/jsx-runtime', 'react-dom', 'zod', '@miolo/contracts', '@miolo/module-kit', '@miolo/ui'];

export const MODULE_LOG_LINES = 500;

export const MODULE_START_MS = 30_000;

export const MODULE_PING_MS = 5_000;

export const MODULE_TOOL_LOG_LINES = 100;

export const MODULE_LOOK_WAIT_MS = 20_000;

export const MODULE_LOOK_CLOSED = 'Could not look: Miolo is closed, so nothing can draw the space. Ask the owner to open Miolo, then look again.';

export const MODULE_LOOK_SLOW = 'Could not look: Miolo\'s window did not finish the picture in time. Look again, or ask for one part (parts: ["board"]).';
