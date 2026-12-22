import { rpc } from '../../services/rpc/rpc.client';
import { MODULE_VIEWS_POLL_MS, moduleViewHosts } from '../../types/module.types';
import type { ModuleViewFactory } from '../../types/module.types';
import type { ModuleViews } from '@miolo/contracts';
import type { ViewModule, ViewRegistry } from '@miolo/module-kit';

const moduleViewsCache = new Map<string, { js: string; view: ViewModule }>();

const moduleViewsListeners = new Set<() => void>();

const moduleViewsSnapshot = new Map<'views', ViewRegistry>();

const MODULE_NO_ICONS: Partial<Record<string, string>> = {};

const moduleIconsSnapshot = new Map<'icons', Partial<Record<string, string>>>();

const moduleViewsTimer = new Map<'timer', ReturnType<typeof setInterval>>();

async function moduleViewLoad({ id, js, css }: ModuleViews[number]): Promise<[string, ViewModule]> {
  const cached = moduleViewsCache.get(id);

  if (cached?.js === js) {
    return [id, cached.view];
  }

  document.head.querySelector(`link[data-module="${id}"]`)?.remove();

  if (css) {
    const link = document.createElement('link');

    link.rel = 'stylesheet';
    link.href = css;
    link.dataset.module = id;
    document.head.append(link);
  }

  const imported: { default: ModuleViewFactory } = await import(js);
  const view = imported.default((name) => moduleViewHosts.get(name) ?? {});

  moduleViewsCache.set(id, { js, view });

  return [id, view];
}

async function moduleIconsSync(): Promise<void> {
  const next = await rpc.modules.icons().catch(() => null);

  if (next && JSON.stringify(next) !== JSON.stringify(moduleIconsRead())) {
    moduleIconsSnapshot.set('icons', next);
    moduleViewsListeners.forEach((listener) => listener());
  }
}

async function moduleSync(): Promise<void> {
  void moduleIconsSync();
  await moduleViewsSync();
}

async function moduleViewsSync(): Promise<void> {
  const list = await rpc.modules.views().catch(() => null);

  if (!list) {
    return;
  }

  const results = await Promise.allSettled(list.map(moduleViewLoad));
  const next: ViewRegistry = Object.fromEntries(results.flatMap((result) => (result.status === 'fulfilled' ? [result.value] : [])));
  const previous = moduleViewsSnapshot.get('views');

  const isSame = previous !== undefined
    && Object.keys(previous).length === Object.keys(next).length
    && Object.entries(next).every(([id, view]) => previous[id] === view);

  if (!isSame) {
    moduleViewsSnapshot.set('views', next);
    moduleViewsListeners.forEach((listener) => listener());
  }
}

export function moduleViewsRead(): ViewRegistry | null {
  return moduleViewsSnapshot.get('views') ?? null;
}

export function moduleIconsRead(): Partial<Record<string, string>> {
  return moduleIconsSnapshot.get('icons') ?? MODULE_NO_ICONS;
}

export function moduleViewsSubscribe(listener: () => void): () => void {
  moduleViewsListeners.add(listener);

  if (!moduleViewsTimer.has('timer')) {
    void moduleSync();
    moduleViewsTimer.set('timer', setInterval(() => void moduleSync(), MODULE_VIEWS_POLL_MS));
  }

  return () => {
    moduleViewsListeners.delete(listener);

    if (moduleViewsListeners.size === 0) {
      clearInterval(moduleViewsTimer.get('timer'));
      moduleViewsTimer.delete('timer');
    }
  };
}
