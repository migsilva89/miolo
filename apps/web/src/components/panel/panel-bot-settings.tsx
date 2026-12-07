import { useBotSettings } from '../../hooks/use-bot-settings';
import { useProviderModels } from '../../hooks/use-provider-models';
import { PanelBotPage } from './panel-bot-page';
import type { BotSettingPage } from '@miolo/contracts';

interface PanelBotSettingsProps {
  instanceId: string;
  spaceLabel: string;
  botId: string;
  on: boolean;
  isBeside: boolean;
  onSaved: () => void;
  onBack: (() => void) | null;
  page?: BotSettingPage | null;
}

export function PanelBotSettings({ instanceId, spaceLabel, botId, on, isBeside, onSaved, onBack, page = null }: PanelBotSettingsProps) {
  const settings = useBotSettings(instanceId, botId);
  const models = useProviderModels();

  return settings ? (
    <PanelBotPage
      botId={botId}
      instanceId={instanceId}
      isBeside={isBeside}
      models={models}
      page={page}
      spaceLabel={spaceLabel}
      stored={{ ...settings, on }}
      onBack={onBack}
      onSaved={onSaved}
    />
  ) : null;
}
