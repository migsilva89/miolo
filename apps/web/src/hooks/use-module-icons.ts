import { useEffect, useState } from 'react';
import { rpc } from '../services/rpc/rpc.client';

export function useModuleIcons() {
  const [icons, setIcons] = useState<Partial<Record<string, string>>>({});

  useEffect(() => {
    void rpc.modules.list().then((modules) => {
      setIcons(Object.fromEntries(modules.flatMap((module) => (module.icon ? [[module.id, module.icon]] : []))));
    }, () => undefined);
  }, []);

  return icons;
}
