const PAGE_CACHE = 'miolo-page';

const PAGE_KEY = '/';

const PAGE_WAIT_MS = 3000;

const PAGE_HASHED = /^\/[^/]+-[a-z0-9]{8}\.[a-z0-9]+$/u;

self.addEventListener('install', () => void self.skipWaiting());

self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

async function pageKeep(cache, answer) {
  const text = await answer.text();
  const kept = await cache.match(PAGE_KEY);

  if (kept && await kept.text() === text) {
    return;
  }

  await Promise.all((await cache.keys()).map((key) => cache.delete(key)));
  await cache.put(PAGE_KEY, new Response(text, { headers: { 'content-type': 'text/html;charset=utf-8' } }));
}

async function pageOpen(event) {
  const cache = await caches.open(PAGE_CACHE);
  const kept = await cache.match(PAGE_KEY);

  const fresh = fetch(event.request).then(async (answer) => {
    if (answer.ok && !answer.redirected) {
      await pageKeep(cache, answer.clone());
    } else if (kept && !answer.ok) {
      throw new Error(`The computer answered ${answer.status}`);
    }

    return answer;
  });

  event.waitUntil(fresh.catch(() => null));

  if (!kept) {
    return fresh;
  }

  const late = new Promise((resolve) => {
    setTimeout(() => resolve(kept), PAGE_WAIT_MS);
  });

  return Promise.race([fresh.catch(() => kept), late]);
}

async function pageFile(request) {
  const cache = await caches.open(PAGE_CACHE);
  const kept = await cache.match(request);

  if (kept) {
    return kept;
  }

  const answer = await fetch(request);

  if (answer.status === 200) {
    await cache.put(request, answer.clone());
  }

  return answer;
}

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  if (event.request.method !== 'GET' || url.origin !== self.location.origin) {
    return;
  }

  if (event.request.mode === 'navigate' && url.pathname === PAGE_KEY) {
    event.respondWith(pageOpen(event));
  } else if (PAGE_HASHED.test(url.pathname)) {
    event.respondWith(pageFile(event.request));
  }
});

self.addEventListener('push', (event) => {
  const notice = event.data ? event.data.json() : { title: 'Miolo', body: '', url: '/?mobile', tag: 'miolo' };

  event.waitUntil(self.registration.showNotification(notice.title, {
    body: notice.body,
    tag: notice.tag,
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    data: { url: notice.url },
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url ?? '/?mobile', self.location.origin).href;

  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
    const open = windows.find((each) => new URL(each.url).origin === self.location.origin);

    if (open) {
      return open.navigate(url).then((client) => (client ?? open).focus());
    }

    return self.clients.openWindow(url);
  }));
});
