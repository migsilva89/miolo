import { dockSettings } from '@miolo/contracts';
import { useEffect, useState } from 'react';
import { DOCK_REFRESH_MS } from '../components/dock/dock.constants';
import { dockSend } from '../components/dock/dock.utils';
import { rpc } from '../services/rpc/rpc.client';
import type { DockSettings, Routine } from '@miolo/contracts';

export function useDock() {
  const [settings, setSettings] = useState<DockSettings>(() => dockSettings.parse({}));
  const [isLoaded, setIsLoaded] = useState(false);
  const [routines, setRoutines] = useState<Routine[]>([]);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let isLive = true;

    const dockRead = () => {
      void rpc.system.info().then((info) => {
        if (!isLive) {
          return;
        }

        setSettings(info.dock);
        setIsLoaded(true);
        dockSend({ dock: { do: 'settings', settings: info.dock } });
      }, () => undefined);
      void rpc.bots.overview().then((overview) => {
        if (!isLive) {
          return;
        }

        setRoutines(overview.routines);
      }, () => undefined);
    };

    dockRead();
    const timer = setInterval(dockRead, DOCK_REFRESH_MS);

    return () => {
      isLive = false;
      clearInterval(timer);
    };
  }, [version]);

  const reload = () => setVersion((current) => current + 1);

  return { settings, isLoaded, routines, reload };
}
