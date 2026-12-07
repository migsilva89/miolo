import { BOT_COLORS, BOT_NEW_PERMISSION } from '@miolo/contracts';
import { BotFace, COLOR_BY_ID } from '@miolo/ui';
import { AlarmClock, ShieldCheck, Sparkles } from 'lucide-react';
import { useProviders } from '../../hooks/use-providers';
import dialog from '../dialog/dialog.module.css';
import { routineScheduleText } from '../routine/routine.utils';
import styles from './welcome-bot.module.css';
import { WELCOME_BOT_PERMISSION } from './welcome.constants';
import type { BotFace as BotFaceValue, BotPermission, ModuleBotSuggestion } from '@miolo/contracts';

interface WelcomeBotCardProps {
  bot: Omit<ModuleBotSuggestion, 'permission'> & { permission?: BotPermission };
  name: string;
  face: BotFaceValue;
  spaceName: string;
  skipped: Set<string>;
  isBlank: boolean;
  isAwake: boolean;
  onName: (name: string) => void;
  onColor: (color: BotFaceValue['color']) => void;
  onSkipped: (skipped: Set<string>) => void;
}

export function WelcomeBotCard({ bot, name, face, spaceName, skipped, isBlank, isAwake, onName, onColor, onSkipped }: WelcomeBotCardProps) {
  const { list, models } = useProviders();
  const modelName = models.find((model) => model.provider === list?.defaultModel?.provider && model.id === list.defaultModel.id)?.name ?? null;

  return (
    <div className={styles.bot}>
      <div className={styles.who}>
        <BotFace
          body={face.body}
          color={face.color}
          mood="resting"
          size={56}
        />
        <span className={styles.naming}>
          <input
            aria-label="Bot name"
            className={styles.name}
            disabled={isAwake}
            maxLength={40}
            value={name}
            onChange={(event) => onName(event.target.value)}
          />
          <small>Lives in your {spaceName} space</small>
        </span>
        {isAwake ? null : (
          <span className={styles.colors}>
            {BOT_COLORS.map((option) => (
              <button
                aria-label={option}
                aria-pressed={option === face.color}
                className={styles.color}
                key={option}
                style={{ background: COLOR_BY_ID.get(option)?.hex }}
                type="button"
                onClick={() => onColor(option)}
              />
            ))}
          </span>
        )}
      </div>
      {bot.about ? <p className={styles.about}>{bot.about}</p> : null}
      {isBlank ? <p className={styles.about}>A bot with no instructions yet. Tell it what to do in its first chat.</p> : null}
      <span className={styles.badges}>
        <span className={styles.badge}><ShieldCheck size={12} /> {WELCOME_BOT_PERMISSION[bot.permission ?? BOT_NEW_PERMISSION]}</span>
        {modelName ? <span className={styles.badge}><Sparkles size={12} /> Thinks with {modelName}</span> : null}
      </span>
      {bot.routines.map((routine) => (
        <label className={styles.row} key={routine.name}>
          <span className={styles.rowIcon}><AlarmClock size={16} /></span>
          <span>
            <b>{routine.name}</b>
            <small>{routineScheduleText({
              kind: 'cron',
              expression: routine.cron,
              timezone: '',
            })}</small>
          </span>
          <input
            checked={!skipped.has(routine.name)}
            className={dialog.toggle}
            disabled={isAwake}
            type="checkbox"
            onChange={(event) => {
              const next = new Set(skipped);

              if (event.target.checked) {
                next.delete(routine.name);
              } else {
                next.add(routine.name);
              }

              onSkipped(next);
            }}
          />
        </label>
      ))}
    </div>
  );
}
