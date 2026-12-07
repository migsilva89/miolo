import { Button } from '@miolo/ui';
import { UsageDialog } from '../usage/usage-dialog';

interface PanelBotUsageProps {
  instanceId: string;
  botId: string;
}

export function PanelBotUsage({ instanceId, botId }: PanelBotUsageProps) {
  return (
    <UsageDialog
      defaultOpen
      initialBot={{ instanceId, botId }}
      trigger={<Button size="sm" type="button">Open Usage</Button>}
    />
  );
}
