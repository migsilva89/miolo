import { BOT_BACKDROPS, BOT_BODIES, BOT_COLORS } from '@miolo/contracts';
import { BotFace } from '@miolo/ui';
import backdrop from '../chat/chat-backdrop.module.css';
import { chatBotStyle } from '../chat/chat.utils';
import styles from './panel-bot-page.module.css';
import { PanelBotVoice } from './panel-bot-voice';
import type { BotFace as BotFaceValue, BotSettings } from '@miolo/contracts';

interface PanelBotProfileProps {
  draft: BotSettings;
  onChange: (change: Partial<BotSettings>) => void;
}

export function PanelBotProfile({ draft, onChange }: PanelBotProfileProps) {
  const setFace = (change: Partial<BotFaceValue>) => onChange({ face: { ...draft.face, ...change } });

  return (
    <div className={styles.panel}>
      <div className={styles.row}>
        <span className={styles.rowText}><span className={styles.rowTitle}>Colour</span></span>
        <span className={styles.swatches}>
          {BOT_COLORS.map((color) => (
            <button
              aria-label={color}
              aria-pressed={draft.face.color === color}
              className={styles.swatch}
              key={color}
              type="button"
              onClick={() => setFace({ color })}
            >
              <BotFace
                body="circle"
                color={color}
                mood="resting"
                size={20}
              />
            </button>
          ))}
        </span>
      </div>
      <div className={styles.row}>
        <span className={styles.rowText}><span className={styles.rowTitle}>Shape</span></span>
        <span className={styles.swatches}>
          {BOT_BODIES.map((body) => (
            <button
              aria-label={body}
              aria-pressed={draft.face.body === body}
              className={styles.swatch}
              key={body}
              type="button"
              onClick={() => setFace({ body })}
            >
              <BotFace
                body={body}
                color={draft.face.color}
                mood="resting"
                size={20}
              />
            </button>
          ))}
        </span>
      </div>
      <div className={styles.row}>
        <span className={styles.rowText}><span className={styles.rowTitle}>Chat backdrop</span></span>
        <span className={styles.backdrops}>
          {BOT_BACKDROPS.map((choice) => (
            <button
              aria-label={choice}
              aria-pressed={draft.backdrop === choice}
              className={`${styles.backdropChip} ${backdrop.layer}`}
              data-backdrop={choice}
              key={choice}
              style={chatBotStyle(draft.face.color)}
              title={choice}
              type="button"
              onClick={() => onChange({ backdrop: choice })}
            >
              <i className={styles.backdropOwn} />
              <i className={styles.backdropBot} />
              <span className={styles.backdropName}>{choice}</span>
            </button>
          ))}
        </span>
      </div>
      <PanelBotVoice
        draft={draft}
        onChange={onChange}
      />
    </div>
  );
}
