import { dlopen, FFIType, ptr } from 'bun:ffi';
import type { BrowserWindow } from 'electrobun/main';

// Windows: the extended window style, and the two flags that let clicks fall through a layered window.
const WINDOW_MOUSE_STYLE = -20;

const WINDOW_MOUSE_LAYERED = 0x80000n;

const WINDOW_MOUSE_TRANSPARENT = 0x20n;

const WINDOW_MOUSE_OBJC = '/usr/lib/libobjc.A.dylib';

function windowMouseText(text: string) {
  return ptr(Buffer.from(`${text}\0`));
}

// objc_msgSend is called with a different shape per message, so it is bound once per shape.
function windowMouseObjc() {
  const send = (args: FFIType[], returns: FFIType) => dlopen(WINDOW_MOUSE_OBJC, { objc_msgSend: { args, returns } }).symbols.objc_msgSend;

  const runtime = dlopen(WINDOW_MOUSE_OBJC, {
    sel_registerName: { args: [FFIType.ptr], returns: FFIType.ptr },
    objc_getClass: { args: [FFIType.ptr], returns: FFIType.ptr },
    objc_autoreleasePoolPush: { args: [], returns: FFIType.ptr },
    objc_autoreleasePoolPop: { args: [FFIType.ptr], returns: FFIType.void },
    class_getMethodImplementation: { args: [FFIType.ptr, FFIType.ptr], returns: FFIType.ptr },
    class_replaceMethod: { args: [FFIType.ptr, FFIType.ptr, FFIType.ptr, FFIType.ptr], returns: FFIType.ptr },
  }).symbols;

  return {
    runtime,
    objectOf: send([FFIType.ptr, FFIType.ptr, FFIType.ptr], FFIType.ptr),
    argument: send([FFIType.ptr, FFIType.ptr, FFIType.ptr, FFIType.i64], FFIType.void),
    plain: send([FFIType.ptr, FFIType.ptr], FFIType.void),
    onMain: send([FFIType.ptr, FFIType.ptr, FFIType.ptr, FFIType.ptr, FFIType.bool], FFIType.void),
    selector: (name: string) => runtime.sel_registerName(windowMouseText(name)),
  };
}

const windowMouseMac = process.platform === 'darwin' ? windowMouseObjc() : null;

const windowMouseWindows = process.platform === 'win32'
  ? dlopen('user32.dll', {
    GetWindowLongPtrW: { args: [FFIType.ptr, FFIType.i32], returns: FFIType.i64 },
    SetWindowLongPtrW: { args: [FFIType.ptr, FFIType.i32, FFIType.i64], returns: FFIType.i64 },
  })
  : null;

// macOS does not pass clicks through the transparent pixels of a web view's window (proven 2026-12-02: the dock page
// received clicks on its empty background), so the dock window ignores the mouse whenever the pointer is not over what
// the dock draws: AppKit's `ignoresMouseEvents` on macOS, `WS_EX_TRANSPARENT` on Windows. Electrobun has no call for it,
// so it goes to the system through the window handle (`BrowserWindow.ptr`: an NSWindow, or an HWND). The window's code
// runs on a worker thread and AppKit must only be touched on the main thread (a direct call crashed Miolo-dev with
// "Must only be used from the main thread"), so on macOS the change travels as an NSInvocation performed there.
function windowMouseMacIgnore(handle: NonNullable<BrowserWindow['ptr']>, isIgnored: boolean) {
  if (!windowMouseMac) {
    return;
  }

  const { runtime, objectOf, argument, plain, onMain, selector } = windowMouseMac;
  const pool = runtime.objc_autoreleasePoolPush();
  const setter = selector('setIgnoresMouseEvents:');
  const signature = objectOf(handle, selector('methodSignatureForSelector:'), setter);
  const invocation = objectOf(runtime.objc_getClass(windowMouseText('NSInvocation')), selector('invocationWithMethodSignature:'), signature);
  const value = new Uint8Array([isIgnored ? 1 : 0]);

  objectOf(invocation, selector('setSelector:'), setter);
  objectOf(invocation, selector('setTarget:'), handle);
  argument(invocation, selector('setArgument:atIndex:'), ptr(value), 2);
  plain(invocation, selector('retainArguments'));
  onMain(invocation, selector('performSelectorOnMainThread:withObject:waitUntilDone:'), selector('invoke'), null, false);
  runtime.objc_autoreleasePoolPop(pool);
}

export function windowMouseIgnore(window: BrowserWindow, isIgnored: boolean) {
  const handle = window.ptr;

  if (!handle) {
    return;
  }

  if (windowMouseMac) {
    windowMouseMacIgnore(handle, isIgnored);

    return;
  }

  if (windowMouseWindows) {
    const style = BigInt(windowMouseWindows.symbols.GetWindowLongPtrW(handle, WINDOW_MOUSE_STYLE));
    const next = isIgnored ? style | WINDOW_MOUSE_LAYERED | WINDOW_MOUSE_TRANSPARENT : style & ~WINDOW_MOUSE_TRANSPARENT;

    windowMouseWindows.symbols.SetWindowLongPtrW(handle, WINDOW_MOUSE_STYLE, next);
  }
}

// A window of an app that is not in front spends the first click on bringing the app forward, unless the view under the
// pointer accepts the first mouse; a web view does not, so the first click on the dock did nothing (2026-12-02: every
// face needed two clicks after working in another app). Every Miolo page accepts it (the owner chose the dock and the
// main window alike), with AppKit's own `-[NSSlider acceptsFirstMouse:]`, which only returns YES. A dock-only version
// would swap the web view's class, which WebKit's key-value observing already swapped (that crashed Miolo-dev).
export function windowMouseFirstClick() {
  if (!windowMouseMac) {
    return;
  }

  const { runtime, selector } = windowMouseMac;
  const webView = runtime.objc_getClass(windowMouseText('WKWebView'));
  const accepts = selector('acceptsFirstMouse:');
  const yes = runtime.class_getMethodImplementation(runtime.objc_getClass(windowMouseText('NSSlider')), accepts);

  if (webView && yes) {
    runtime.class_replaceMethod(webView, accepts, yes, windowMouseText('c@:@'));
  }
}
