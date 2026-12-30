export const WINDOW_APP_ID = 'app.miolo.window';

export const WINDOW_CHANNEL = 'miolo';

export const WINDOW_LOGIN_CHANNEL = 'miolo-login';

export const WINDOW_BACKGROUND = '#060606';

export const WINDOW_MIN_SIZE = { minWidth: 640, minHeight: 480 };

// The page the window shows when the service could not start: the welcome's black, dot and one line with the reason. It loads nothing from the network, so it shows at once on macOS and Windows alike.
const WINDOW_FAILED_HTML = `<!doctype html>
<html><head><meta charset="utf-8"><title>Miolo</title><style>
html, body { height: 100%; margin: 0; background: #060606; font: 12px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
body { display: grid; place-content: center; justify-items: center; gap: 28px; -webkit-user-select: none; user-select: none; }
.dot { width: 4px; height: 4px; border-radius: 50%; background: #fff6ea; box-shadow: 0 0 18px 4px rgb(217 180 138 / .35); }
p { margin: 0; letter-spacing: .32em; text-transform: uppercase; color: rgb(239 226 208 / .45); animation: breathe 2.6s ease-in-out infinite; }
@keyframes breathe { 50% { color: rgb(239 226 208 / .85); } }
@media (prefers-reduced-motion: reduce) { p { animation: none; } }
</style></head><body><i class="dot"></i><p>Starting Miolo</p></body></html>`;

// While Miolo starts: no words, only the dot with the brain's five colours orbiting it until the home is ready.
export const WINDOW_LOADING_HTML = `<!doctype html>
<html><head><meta charset="utf-8"><title>Miolo</title><style>
html, body { height: 100%; margin: 0; background: #060606; }
body { display: grid; place-content: center; -webkit-user-select: none; user-select: none; }
.orb { position: relative; width: 120px; height: 120px; }
.core { position: absolute; left: 50%; top: 50%; width: 6px; height: 6px; margin: -3px; border-radius: 50%; background: #fff6ea; box-shadow: 0 0 22px 6px rgb(217 180 138 / .35); animation: pulse 1.8s ease-in-out infinite; }
.ring { position: absolute; inset: 0; animation: spin 2.4s linear infinite; }
.ring i { position: absolute; left: 50%; top: 50%; width: 5px; height: 5px; margin: -2.5px; border-radius: 50%; background: var(--c); box-shadow: 0 0 12px 2px var(--c); opacity: 0; animation: orbit 2.4s cubic-bezier(.6, 0, .4, 1) infinite; animation-delay: var(--d); }
.ring i:nth-child(1) { --c: #f2c28b; --d: 0s; } .ring i:nth-child(2) { --c: #f29a9a; --d: -.48s; } .ring i:nth-child(3) { --c: #8fe0b4; --d: -.96s; }
.ring i:nth-child(4) { --c: #8fb8f5; --d: -1.44s; } .ring i:nth-child(5) { --c: #c6a6f5; --d: -1.92s; }
@keyframes spin { to { transform: rotate(360deg); } }
@keyframes pulse { 50% { transform: scale(1.35); box-shadow: 0 0 30px 10px rgb(217 180 138 / .45); } }
@keyframes orbit { 0% { transform: rotate(0deg) translateX(14px) scale(.4); opacity: 0; } 25% { opacity: 1; } 50% { transform: rotate(180deg) translateX(46px) scale(1); opacity: 1; } 100% { transform: rotate(360deg) translateX(14px) scale(.4); opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .ring, .ring i, .core { animation: none; } .ring i { opacity: .8; } }
</style></head><body><div class="orb"><i class="core"></i><div class="ring"><i></i><i></i><i></i><i></i><i></i></div></div></body></html>`;

// The same page when the service could not start, with the reason, so the window never waits for ever.
export function windowStartingFailed(reason: string): string {
  const text = reason.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

  return WINDOW_FAILED_HTML.replace('<p>Starting Miolo</p>', `<p style="animation: none; max-width: 520px; text-align: center; letter-spacing: .08em; text-transform: none">Miolo could not start: ${text}. Quit it and open it again.</p>`);
}
