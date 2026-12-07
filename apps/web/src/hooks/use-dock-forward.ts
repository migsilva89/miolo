import { useEffect } from 'react';
import { DOCK_REFRESH_MS } from '../components/dock/dock.constants';
import { dockSend } from '../components/dock/dock.utils';
import { rpc } from '../services/rpc/rpc.client';

export function useDockForward() {
  useEffect(() => {
    if (!window.__electrobunSendToHost) {
      return;
    }

    const dockForward = () => {
      void rpc.system.info().then((info) => dockSend({ dock: { do: 'settings', settings: info.dock } }), () => undefined);
    };

    dockForward();
    const timer = setInterval(dockForward, DOCK_REFRESH_MS);

    return () => clearInterval(timer);
  }, []);
}
