import { BOT_NO_SPACE } from '@miolo/contracts';
import { BotFace, Popover, PopoverContent, PopoverTrigger, Tooltip } from '@miolo/ui';
import { SendHorizontal } from 'lucide-react';
import { useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import styles from './space-send.module.css';
import { spaceSendBuild, spaceSendKind } from './space-send.utils';
import windowStyles from './space-window.module.css';
import type { SpaceView } from '../../types/space.types';
import type { InstanceSummary } from '@miolo/contracts';

interface SpaceSendProps {
  instances: InstanceSummary[];
  view: SpaceView;
  onSent: (target: { instanceId: string; botId: string }) => void;
}

export function SpaceSend({ instances, view, onSent }: SpaceSendProps) {
  const kind = spaceSendKind(view.pane);
  const [isOpen, setIsOpen] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const bots = instances.flatMap((instance) => instance.bots.map((bot) => ({
    bot,
    instanceId: instance.id,
    space: instance.id === BOT_NO_SPACE ? 'Home' : instance.label,
  })));

  if (kind === null) {
    return null;
  }

  const send = async (instanceId: string, botId: string) => {
    setIsSending(true);
    setFailure(null);

    const { failure: unreadable, ...content } = await spaceSendBuild(kind, view).catch(() => ({ failure: 'It could not be read.', text: '', attachments: [] }));

    if (unreadable) {
      setFailure(unreadable);
    } else {
      const isSent = await rpc.bots.send({
        instanceId,
        botId,
        ...content,
      }).then(() => true, () => false);

      if (isSent) {
        setIsOpen(false);
        onSent({ instanceId, botId });
      } else {
        setFailure('It was not sent.');
      }
    }

    setIsSending(false);
  };

  return (
    <Popover
      open={isOpen}
      onOpenChange={(open) => {
        setIsOpen(open);
        setFailure(null);
      }}
    >
      <Tooltip content="Send to bot" side="bottom">
        <PopoverTrigger asChild>
          <button
            aria-label="Send to bot"
            className={windowStyles.tool}
            type="button"
          ><SendHorizontal size={15} /></button>
        </PopoverTrigger>
      </Tooltip>
      <PopoverContent
        align="end"
        aria-label="Send to bot"
        className={styles.panel}
        side="bottom"
      >
        {bots.length === 0 ? <p className={styles.empty}>No bots yet</p> : bots.map(({ bot, instanceId, space }) => (
          <button
            className={styles.row}
            disabled={isSending}
            key={`${instanceId}/${bot.id}`}
            type="button"
            onClick={() => void send(instanceId, bot.id)}
          >
            <BotFace
              body={bot.face.body}
              color={bot.face.color}
              mood="resting"
              size={24}
            />
            <span className={styles.name}>{bot.name}</span>
            <span className={styles.chip}>{space}</span>
          </button>
        ))}
        {failure ? <p className={styles.failure} role="alert">{failure}</p> : null}
      </PopoverContent>
    </Popover>
  );
}
