import { Button } from '@miolo/ui';
import { useEffect, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import { AccountLogo } from '../account/account-logo';
import styles from './panel-bot-page.module.css';
import type { AccountConnector } from '@miolo/contracts';

interface PanelBotMcpCatalogProps {
  present: string[];
  onConnect: (server: { name: string; address: string }) => Promise<void>;
}

export function PanelBotMcpCatalog({ present, onConnect }: PanelBotMcpCatalogProps) {
  const [connectors, setConnectors] = useState<AccountConnector[]>([]);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    void rpc.accounts.connectors().then(setConnectors);
  }, []);

  const services = connectors.flatMap((connector) => connector.ways.flatMap((way) => (way.kind === 'mcp' ? [{ connector, url: way.url, about: way.about }] : [])));

  if (services.length === 0) {
    return null;
  }

  return (
    <div className={styles.mcpAdd}>
      <p className={styles.mcpAddTitle}>Connect a service</p>
      <p className={styles.hint}>You sign in on the service&apos;s own page; Miolo keeps the sign-in.</p>
      <div className={styles.mcpCatalog}>
        {services.map(({ connector, url, about }) => (
          <Button
            disabled={busy !== null || present.includes(connector.id)}
            key={connector.id}
            size="sm"
            title={about}
            variant="secondary"
            onClick={() => {
              setBusy(connector.id);
              void onConnect({ name: connector.id, address: url }).finally(() => setBusy(null));
            }}
          >
            <AccountLogo icon={connector.icon} />
            {present.includes(connector.id) ? `${connector.name} added` : connector.name}
          </Button>
        ))}
      </div>
    </div>
  );
}
