import { dlopen, FFIType, ptr } from 'bun:ffi';

const WINDOW_GPU_ARGUMENTS = 'WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS';

const WINDOW_GPU_HIGH_PERFORMANCE = '--force_high_performance_gpu';

function windowGpuWide(text: string) {
  return Buffer.from(`${text}\0`, 'utf16le');
}

// On a laptop with two GPUs, Windows gives WebView2 the integrated one, which also draws the desktop and every other
// app. The home brain filled it (about 60%) and stalled Chrome and the desktop while the NVIDIA stood idle. WebView2
// reads this variable when it starts its browser, so Miolo's pages ask for the high-performance GPU. The window's code
// runs in a worker, whose process.env does not reach the process's environment, so it is set through kernel32; it lives
// only in this process, and a PC with one GPU keeps it.
if (process.platform === 'win32') {
  const current = process.env[WINDOW_GPU_ARGUMENTS] ?? '';

  if (!current.includes(WINDOW_GPU_HIGH_PERFORMANCE)) {
    const value = `${current} ${WINDOW_GPU_HIGH_PERFORMANCE}`.trim();
    const kernel = dlopen('kernel32.dll', { SetEnvironmentVariableW: { args: [FFIType.ptr, FFIType.ptr], returns: FFIType.i32 } });

    kernel.symbols.SetEnvironmentVariableW(ptr(windowGpuWide(WINDOW_GPU_ARGUMENTS)), ptr(windowGpuWide(value)));
    kernel.close();
    process.env[WINDOW_GPU_ARGUMENTS] = value;
  }
}
