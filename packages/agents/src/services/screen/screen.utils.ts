import { dlopen, FFIType } from 'bun:ffi';
import { Monitor, Window } from 'node-screenshots';
import { SCREEN_WINDOWS_MAX } from './screen.constants';
import type * as ScreenTypes from '../../types/screen.types';

export function screenIsAllowed(shouldAsk: boolean): boolean {
  if (process.platform !== 'darwin') {
    return true;
  }

  const graphics = dlopen('/System/Library/Frameworks/CoreGraphics.framework/CoreGraphics', {
    CGPreflightScreenCaptureAccess: { args: [], returns: FFIType.bool },
    CGRequestScreenCaptureAccess: { args: [], returns: FFIType.bool },
  });

  try {
    return graphics.symbols.CGPreflightScreenCaptureAccess() || (shouldAsk && graphics.symbols.CGRequestScreenCaptureAccess());
  } finally {
    graphics.close();
  }
}

export function screenDisplays(): ScreenTypes.ScreenDisplay[] {
  return Monitor.all().map((monitor) => ({
    id: monitor.id(),
    name: monitor.name(),
    width: monitor.width(),
    height: monitor.height(),
    scale: monitor.scaleFactor(),
    primary: monitor.isPrimary(),
  }));
}

export function screenWindows(): ScreenTypes.ScreenWindow[] {
  return Window.all()
    .filter((window) => !window.isMinimized() && window.width() > 40 && window.height() > 40 && window.appName() !== 'Window Server' && window.pid() !== process.pid)
    .slice(0, SCREEN_WINDOWS_MAX)
    .map((window) => ({
      id: window.id(),
      app: window.appName(),
      title: window.title(),
      width: window.width(),
      height: window.height(),
    }));
}

export function screenName(input: { target?: string; id?: number }): string {
  if (input.target === 'window') {
    const window = screenWindows().find((candidate) => candidate.id === input.id);

    return window ? `the window "${window.title || window.app}"${window.title ? ` (${window.app})` : ''}` : `window ${input.id ?? ''}`;
  }

  const display = screenDisplays().find((candidate) => candidate.id === input.id);

  return display ? `the screen "${display.name}"` : `screen ${input.id ?? ''}`;
}

export async function screenShoot(input: ScreenTypes.ScreenCaptureInput): Promise<ScreenTypes.ScreenShot> {
  const source = input.target === 'window'
    ? Window.all().find((window) => window.id() === input.id)
    : Monitor.all().find((monitor) => monitor.id() === input.id);

  if (!source) {
    return { kind: 'failed', reason: `There is no ${input.target} with id ${input.id}; call screen_list again.` };
  }

  try {
    const image = await source.captureImage();

    return { kind: 'shot', png: await image.toPng(), name: screenName(input) };
  } catch (error) {
    return { kind: 'failed', reason: `The capture failed: ${error instanceof Error ? error.message : 'unknown reason'}.` };
  }
}
