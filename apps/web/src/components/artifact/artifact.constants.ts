export const ARTIFACT_FRAME_TOKENS = [
  '--background', '--surface', '--surface-raised', '--surface-muted', '--foreground', '--text-secondary', '--text-muted',
  '--border', '--border-subtle', '--border-strong', '--accent', '--success', '--warning', '--danger', '--info',
  '--tone-teal', '--tone-sky', '--tone-orchid', '--tone-violet', '--tone-rose', '--tone-amber', '--tone-green',
  '--radius-control', '--radius-panel', '--radius-surface', '--radius-pill', '--font-mono',
  '--text-readout', '--text-readout-sm', '--weight-readout', '--tracking-readout',
] as const;

export const ARTIFACT_FONT_SHEET = '/fonts/fonts.css';

export const ARTIFACT_PICTURE_WIDTH = 960;

export const ARTIFACT_PICTURE_DROP = 'script, iframe, frame, frameset, object, embed, link, meta, base, noscript, template';

export const ARTIFACT_PICTURE_URLS = new Set(['src', 'srcset', 'href', 'xlink:href', 'action', 'formaction', 'poster', 'background', 'data', 'ping']);

export const ARTIFACT_FRAME_HEIGHT = { min: 80, max: 1600, start: 320, preview: 420 } as const;

export const ARTIFACT_VIEWPORT_HEIGHT = /(?<![\w.+/])(\d*\.?\d+)[dsl]?vh(?![\w+/=])/gu;

export const ARTIFACT_STATE_SAVE_MS = 400;

export const ARTIFACT_KIT = `
html{scrollbar-gutter:stable;color:var(--foreground);font-family:"Geist Variable",-apple-system,"Segoe UI",system-ui,sans-serif;font-size:14px;line-height:1.45;-webkit-font-smoothing:antialiased}
body{margin:0}*,*::before,*::after{box-sizing:border-box}img,svg,canvas{max-width:100%}
a{color:inherit;text-decoration:underline;text-decoration-color:color-mix(in oklab,currentColor 35%,transparent);text-underline-offset:2px}
.m-stack{display:flex;flex-direction:column;gap:16px;min-width:0}
.m-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px}
.m-h1{margin:0;font-size:22px;font-weight:600;letter-spacing:-.02em}
.m-h2{margin:0;font-size:17px;font-weight:600;letter-spacing:-.01em}
.m-h3{margin:0;font-size:14px;font-weight:600}
.m-text{margin:0}.m-muted{color:var(--text-muted)}
.m-card{padding:16px 18px;border:1px solid var(--border);border-radius:var(--radius-panel);background:linear-gradient(color-mix(in oklab,var(--surface-raised) 80%,transparent),var(--surface))}
.m-list{display:flex;flex-direction:column}
.m-row{display:flex;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid var(--border-subtle)}
.m-row:last-child{border-bottom:0}
.m-table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}
.m-table th{padding:0 10px 10px;border-bottom:1px solid var(--border);color:var(--text-muted);font-size:12px;font-weight:500;text-align:left}
.m-table td{padding:11px 10px;border-bottom:1px solid var(--border-subtle)}
.m-stat{display:flex;flex-direction:column;gap:2px}
.m-label{color:var(--text-muted);font-size:12px}
.m-value{font-size:24px;font-weight:600;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
.m-up{color:var(--tone-rose)}.m-down{color:var(--tone-green)}.m-good{color:var(--tone-green)}.m-bad{color:var(--tone-rose)}
.m-teal{--t:var(--tone-teal)}.m-sky{--t:var(--tone-sky)}.m-violet{--t:var(--tone-violet)}.m-orchid{--t:var(--tone-orchid)}.m-rose{--t:var(--tone-rose)}.m-amber{--t:var(--tone-amber)}.m-green{--t:var(--tone-green)}
.m-tile{display:inline-grid;place-items:center;width:30px;height:30px;flex-shrink:0;border-radius:9px;background:color-mix(in oklab,var(--t,var(--text-muted)) 16%,transparent);color:var(--t,var(--text-secondary));font-size:12px;font-weight:600}
.m-tag{display:inline-flex;align-items:center;padding:2px 8px;border-radius:999px;background:color-mix(in oklab,var(--t,var(--text-muted)) 16%,transparent);color:var(--t,var(--text-secondary));font-size:11.5px;font-weight:500}
.m-badge{display:inline-flex;align-items:center;padding:2px 8px;border:1px solid var(--border);border-radius:999px;color:var(--text-secondary);font-size:11.5px}
.m-button{display:inline-flex;align-items:center;gap:6px;padding:7px 14px;border:1px solid var(--border);border-radius:var(--radius-control);background:var(--surface-muted);color:var(--foreground);font:inherit;cursor:pointer}
.m-button:hover{border-color:var(--border-strong)}
`;

export const ARTIFACT_BOOTSTRAP = `(function () {
  var previous = 0;
  var wasWide = false;
  var width = innerWidth;
  var isEcho = false;
  addEventListener('resize', function () {
    isEcho = innerWidth === width;
    width = innerWidth;
    requestAnimationFrame(function () { requestAnimationFrame(function () { isEcho = false; }); });
  });
  var resize = function () {
    if (isEcho) { return; }
    var height = Math.ceil(document.documentElement.getBoundingClientRect().height);
    var isWide = document.documentElement.scrollWidth > document.documentElement.clientWidth + 1;
    if (height !== previous || isWide !== wasWide) { previous = height; wasWide = isWide; parent.postMessage({ type: 'miolo.artifact-height', height: height, isWide: isWide }, '*'); }
  };
  new ResizeObserver(resize).observe(document.documentElement);
  addEventListener('load', resize);
  var canScroll = function (node, dx, dy) {
    for (var el = node; el && el !== document.documentElement; el = el.parentElement) {
      var style = getComputedStyle(el);
      if (dy && /auto|scroll/.test(style.overflowY) && (dy < 0 ? el.scrollTop > 0 : el.scrollTop + el.clientHeight < el.scrollHeight - 1)) { return true; }
      if (dx && /auto|scroll/.test(style.overflowX) && (dx < 0 ? el.scrollLeft > 0 : el.scrollLeft + el.clientWidth < el.scrollWidth - 1)) { return true; }
    }
    var root = document.scrollingElement;
    return Boolean(root && dy && (dy < 0 ? root.scrollTop > 0 : root.scrollTop + root.clientHeight < root.scrollHeight - 1));
  };
  addEventListener('wheel', function (event) {
    var unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1;
    var dx = event.deltaX * unit;
    var dy = event.deltaY * unit;
    if (!canScroll(event.target instanceof Element ? event.target : null, dx, dy)) { parent.postMessage({ type: 'miolo.artifact-wheel', dx: dx, dy: dy }, '*'); }
  }, { passive: true });
  addEventListener('click', function (event) {
    var link = event.target instanceof Element ? event.target.closest('a[href]') : null;
    if (!link) { return; }
    event.preventDefault();
    if (/^https?:/i.test(link.href)) { parent.postMessage({ type: 'miolo.artifact-link', url: link.href }, '*'); }
  });
})();`;

export const ARTIFACT_CHART_COLORS = [
  'var(--tone-teal)', 'var(--tone-amber)', 'var(--tone-violet)', 'var(--tone-rose)', 'var(--tone-sky)', 'var(--tone-green)',
] as const;

export const ARTIFACT_GAUGE_TONES = { default: 'accent', success: 'success', destructive: 'danger' } as const;

export const ARTIFACT_MERMAID_THEME = {
  background: 'transparent',
  fontFamily: '"Geist Variable", -apple-system, "Segoe UI", system-ui, sans-serif',
  fontSize: '14px',
  primaryColor: '#24201c',
  primaryTextColor: '#eeeae5',
  primaryBorderColor: '#4a4038',
  secondaryColor: '#1d2a27',
  tertiaryColor: '#1c1915',
  lineColor: '#8a8178',
  textColor: '#d9d4ce',
  edgeLabelBackground: '#1a1714',
  clusterBkg: '#171513',
  clusterBorder: '#3a332c',
  noteBkgColor: '#2e2716',
  noteTextColor: '#f7ead0',
  noteBorderColor: '#6b5a3a',
} as const;

export const ARTIFACT_BOARD_ASSETS = '/excalidraw/';

export const ARTIFACT_BOARD_BACKGROUND = '#ffffff';

export const ARTIFACT_BOARD_SAVE_MS = 1000;

export const ARTIFACT_BOARD_FONT = '20px Excalifont';

export const ARTIFACT_BOARD_PICTURE_MAX = 1600;

export const ARTIFACT_BOARD_UI = {
  canvasActions: {
    loadScene: false,
    export: false,
    saveAsImage: false,
    saveToActiveFile: false,
    toggleTheme: false,
    changeViewBackgroundColor: false,
  },
} as const;

export const ARTIFACT_TOOL_NAME = /(?:^|__)artifact_(?:create|update)$/u;
