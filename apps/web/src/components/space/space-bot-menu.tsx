import { DropdownMenu } from '@miolo/ui';
import { Bell, BellOff, Power, Settings, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { noticeIsMuted, noticeMute } from '../../services/notice/notice.utils';
import { rpc } from '../../services/rpc/rpc.client';
import type { BotSummary } from '@miolo/contracts';
import type { ReactNode } from 'react';

const SPACE_HOUR_MS = 60 * 60 * 1000;

interface SpaceBotMenuProps {
  instanceId: string;
  bot: BotSummary;
  trigger: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onSettings: () => void;
  onChanged: () => Promise<void>;
  onRemoved: () => void;
}

export function SpaceBotMenu({ instanceId, bot, trigger, open, onOpenChange, onSettings, onChanged, onRemoved }: SpaceBotMenuProps) {
  const [isRemoving, setIsRemoving] = useState(false);
  const key = `${instanceId}/${bot.id}`;
  const [isMuted, setIsMuted] = useState(() => noticeIsMuted(key));

  const mute = (forMs: number | null | 'off') => {
    noticeMute(key, forMs);
    setIsMuted(noticeIsMuted(key));
  };

  const muteItems = isMuted ? [{ label: 'Turn notices back on', icon: <Bell size={14} />, onSelect: () => mute('off') }] : [
    { label: 'Mute notices for 1 hour', icon: <BellOff size={14} />, onSelect: () => mute(SPACE_HOUR_MS) },
    { label: 'Mute notices for a day', icon: <BellOff size={14} />, onSelect: () => mute(24 * SPACE_HOUR_MS) },
    { label: 'Mute notices', icon: <BellOff size={14} />, onSelect: () => mute(null) },
  ];

  const turn = async () => {
    await rpc.bots.turn({
      instanceId,
      botId: bot.id,
      on: !bot.on,
    });
    await onChanged();
  };

  const remove = async () => {
    onRemoved();

    try {
      await rpc.bots.remove({ instanceId, botId: bot.id });
    } finally {
      await onChanged();
    }
  };

  const removeItem = isRemoving ? {
    label: `Remove ${bot.name} (restorable for 30 days)`,
    onSelect: () => void remove(),
  } : {
    label: 'Remove…',
    onSelect: (event: Event) => {
      event.preventDefault();
      setIsRemoving(true);
    },
  };

  return (
    <DropdownMenu
      align="start"
      items={[
        { label: 'Bot settings', icon: <Settings size={14} />, onSelect: onSettings },
        { label: bot.on ? 'Turn off' : 'Turn on', icon: <Power size={14} />, onSelect: () => void turn() },
        ...muteItems,
        {
          ...removeItem,
          icon: <Trash2 size={14} />,
          destructive: true,
          separatorBefore: true,
        },
      ]}
      label={`${bot.name} options`}
      open={open}
      trigger={trigger}
      onOpenChange={(next) => {
        setIsRemoving(false);
        onOpenChange?.(next);
      }}
    />
  );
}
