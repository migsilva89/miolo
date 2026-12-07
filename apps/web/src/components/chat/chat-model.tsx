import { BOT_THINKING } from '@miolo/contracts';
import { Popover, PopoverContent, PopoverTrigger, SegmentedControl } from '@miolo/ui';
import { Check, ChevronDown } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useProviderModels } from '../../hooks/use-provider-models';
import { rpc } from '../../services/rpc/rpc.client';
import { PANEL_THINKING_LABELS } from '../panel/panel.constants';
import styles from './chat-model.module.css';
import type { BotModel, BotSettings, BotSummary } from '@miolo/contracts';

interface ChatModelProps {
  instanceId: string;
  bot: BotSummary;
  onModelPage?: () => void;
}

export function ChatModel({ instanceId, bot, onModelPage }: ChatModelProps) {
  const models = useProviderModels();
  const [settings, setSettings] = useState<BotSettings | null>(null);
  const [defaultModel, setDefaultModel] = useState<BotModel | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const chatModelSame = (left: BotModel | null, right: BotModel | null) => left?.provider === right?.provider && left?.id === right?.id;

  useEffect(() => {
    void rpc.bots.settings.get({ instanceId, botId: bot.id }).then(setSettings, () => undefined);
    void rpc.providers.list().then((list) => setDefaultModel(list.defaultModel), () => undefined);
  }, [instanceId, bot.id, isOpen]);

  if (!settings) {
    return null;
  }

  const shown = settings.model ?? defaultModel;
  const modelName = models.find((model) => chatModelSame(model, shown))?.name ?? shown?.id ?? 'No model';
  const effort = settings.thinking ? PANEL_THINKING_LABELS[settings.thinking] : 'Default';

  const save = async (patch: Partial<BotSettings>) => {
    const before = settings;
    const next = { ...settings, ...patch };

    setSettings(next);
    setFailure(null);

    try {
      await rpc.bots.settings.set({
        instanceId,
        botId: bot.id,
        values: next,
      });
    } catch {
      setSettings(before);
      setFailure('Could not change the model. Try again.');
    }
  };

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger
        aria-label={`Model: ${modelName}, effort ${effort}. Change`}
        className={styles.pill}
        title="Model and effort"
        type="button"
      >
        <span className={styles.pillName}>{modelName}</span>
        <span className={styles.pillEffort}>· {effort}</span>
        <ChevronDown size={12} />
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className={styles.menu}
        side="bottom"
      >
        <p className={styles.label}>Model</p>
        <div className={styles.models}>
          <button
            aria-pressed={settings.model === null}
            className={styles.item}
            type="button"
            onClick={() => void save({ model: null })}
          >
            <span className={styles.itemName}>Default</span>
            <span className={styles.itemNote}>{models.find((model) => chatModelSame(model, defaultModel))?.name ?? 'none chosen yet'}</span>
            {settings.model === null ? <Check size={13} /> : null}
          </button>
          {models.map((model) => {
            const isOn = chatModelSame(model, settings.model);

            return (
              <button
                aria-pressed={isOn}
                className={styles.item}
                key={`${model.provider}/${model.id}`}
                type="button"
                onClick={() => void save({ model: { provider: model.provider, id: model.id } })}
              >
                <span className={styles.itemName}>{model.name}</span>
                <span className={styles.itemNote}>{model.provider}</span>
                {isOn ? <Check size={13} /> : null}
              </button>
            );
          })}
        </div>
        <p className={styles.label}>Effort</p>
        <SegmentedControl
          className={styles.effort}
          label="Effort"
          options={[{ value: '', label: 'Default' }, ...BOT_THINKING.map((level) => ({ value: level, label: PANEL_THINKING_LABELS[level] }))]}
          value={settings.thinking ?? ''}
          onValueChange={(value) => void save({ thinking: BOT_THINKING.find((level) => level === value) ?? null })}
        />
        {failure ? <p className={styles.failure}>{failure}</p> : null}
        <div className={styles.foot}>
          <span>Changes {bot.name}'s model, routines too</span>
          {onModelPage ? (
            <button
              className={styles.link}
              type="button"
              onClick={() => {
                setIsOpen(false);
                onModelPage();
              }}
            >Model page</button>
          ) : null}
        </div>
      </PopoverContent>
    </Popover>
  );
}
