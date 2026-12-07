import '@fontsource-variable/geist';
import '@miolo/ui/styles.css';
import '@xterm/xterm/css/xterm.css';
import './styles.css';
import { DOCK_PATH, NOTE_QUICK_PATH } from '@miolo/contracts';
import { StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { pageLazy } from '../services/page/page.utils';
import { pushWorkerStart } from '../services/push/push.utils';
import { rpc } from '../services/rpc/rpc.client';

const DockRoot = pageLazy(async () => (await import('../components/dock/dock-root')).DockRoot);

const NotesQuick = pageLazy(async () => (await import('../components/notes/notes-quick')).NotesQuick);

const HomeRoot = pageLazy(async () => (await import('../components/home/home-root')).HomeRoot);

const MobileRoot = pageLazy(async () => (await import('../components/mobile/mobile-root')).MobileRoot);

const isMobile = new URLSearchParams(location.search).has('mobile') || matchMedia('(max-width: 700px) and (pointer: coarse)').matches;

document.addEventListener('click', (event) => {
  if (isMobile) {
    return;
  }

  const link = event.target instanceof Element ? event.target.closest('a[target="_blank"]') : null;
  const url = link?.getAttribute('href') ?? '';

  if (/^https?:\/\//u.test(url)) {
    event.preventDefault();
    void rpc.system.openUrl({ url });
  }
});

document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: './fonts/fonts.css' }));

document.documentElement.dataset.platform = navigator.userAgent.includes('Mac') ? 'mac' : 'other';

const root = document.querySelector('#root');

const isDock = location.pathname === DOCK_PATH;

const isQuickNote = location.pathname === NOTE_QUICK_PATH;

if (isMobile && !isDock && !isQuickNote) {
  pushWorkerStart();
}

function MainRoot() {
  if (isDock) {
    return <DockRoot />;
  }

  if (isQuickNote) {
    return <NotesQuick />;
  }

  return isMobile ? <MobileRoot /> : <HomeRoot />;
}

if (root) {
  createRoot(root).render(<StrictMode><Suspense fallback={null}><MainRoot /></Suspense></StrictMode>);
}
