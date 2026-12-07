import { BOT_PERMISSIONS } from '@miolo/contracts';
import { Dialog, DialogContent } from '@miolo/ui';
import { useEffect, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import { ChatModel } from '../chat/chat-model';
import { PANEL_PERMISSIONS } from '../panel/panel.constants';
import styles from './mobile-bot-sheet.module.css';
import type * as ContractsTypes from '@miolo/contracts';

interface MobileBotSheetProps {
  instanceId: string;
  bot: ContractsTypes.BotSummary;
  onClose: () => void;
}

export function MobileBotSheet({ instanceId, bot, onClose }: MobileBotSheetProps) {
  const [settings, setSettings] = useState<ContractsTypes.BotSettings | null>(null);
  const [turned, setTurned] = useState<boolean | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [push, setPush] = useState<ContractsTypes.PhonePushState | null>(null);
  const pushKey = `${instanceId}/${bot.id}`;
  const isOn = turned ?? bot.on;

  useEffect(() => {
    void rpc.bots.settings.get({ instanceId, botId: bot.id }).then(setSettings, () => setFailure('The settings could not be read.'));
    void rpc.phone.push().then(setPush, () => undefined);
  }, [instanceId, bot.id]);

  const mute = async (isMuted: boolean) => {
    setFailure(null);
    await rpc.phone.pushMute({ bot: pushKey, isMuted }).then(setPush, () => setFailure('Could not save that. Try again.'));
  };

  const turn = async (on: boolean) => {
    setTurned(on);
    setFailure(null);
    await rpc.bots.turn({
      instanceId,
      botId: bot.id,
      on,
    }).catch(() => {
      setTurned(!on);
      setFailure(`${bot.name} could not be turned ${on ? 'on' : 'off'}.`);
    });
  };

  const ask = async (permission: ContractsTypes.BotPermission) => {
    if (!settings) {
      return;
    }

    const before = settings;

    setSettings({ ...settings, permission });
    setFailure(null);
    await rpc.bots.settings.set({
      instanceId,
      botId: bot.id,
      values: { ...settings, permission },
    }).catch(() => {
      setSettings(before);
      setFailure('Could not save that. Try again.');
    });
  };

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          onClose();
        }
      }}
    >
      <DialogContent
        className={styles.sheet}
        overlayClassName={styles.backdrop}
        title={`${bot.name} · settings`}
      >
        <div className={styles.list}>
          <label className={styles.row}>
            <span className={styles.name}>On</span>
            <input
              aria-checked={isOn}
              checked={isOn}
              className={styles.switch}
              role="switch"
              type="checkbox"
              onChange={(event) => void turn(event.target.checked)}
            />
          </label>
          <div className={styles.row}>
            <span className={styles.name}>Model</span>
            <ChatModel bot={bot} instanceId={instanceId} />
          </div>
          <label className={styles.row}>
            <span className={styles.text}>
              <span className={styles.name}>Asks before</span>
              {settings ? <span className={styles.note}>{PANEL_PERMISSIONS[settings.permission].note}</span> : null}
            </span>
            <select
              className={styles.select}
              disabled={!settings}
              value={settings?.permission ?? 'ask'}
              onChange={(event) => void ask(BOT_PERMISSIONS.find((permission) => permission === event.target.value) ?? 'ask')}
            >
              {BOT_PERMISSIONS.map((permission) => (
                <option key={permission} value={permission}>{PANEL_PERMISSIONS[permission].title}</option>
              ))}
            </select>
          </label>
          {push?.isOn ? (
            <label className={styles.row}>
              <span className={styles.text}>
                <span className={styles.name}>Notify me</span>
                <span className={styles.note}>When it asks you or finishes a long job, on this phone</span>
              </span>
              <input
                aria-checked={!push.muted.includes(pushKey)}
                aria-label={`Notify me about ${bot.name}`}
                checked={!push.muted.includes(pushKey)}
                className={styles.switch}
                role="switch"
                type="checkbox"
                onChange={(event) => void mute(!event.target.checked)}
              />
            </label>
          ) : null}
        </div>
        {failure ? <p className={styles.failure}>{failure}</p> : null}
        <p className={styles.more}>Instructions, skills, routines and memory are changed on the computer.</p>
      </DialogContent>
    </Dialog>
  );
}
