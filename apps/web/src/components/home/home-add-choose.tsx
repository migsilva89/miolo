import { SPACE_BUILDER } from '@miolo/contracts';
import { BotFace } from '@miolo/ui';
import { LayoutGrid, Sparkles, X } from 'lucide-react';
import styles from './home-add.module.css';
import type { ModuleSummary } from '@miolo/contracts';

interface HomeAddChooseProps {
  modules: ModuleSummary[];
  onAsk: () => void;
  onSpace: () => void;
  onBot: () => void;
  onClose: () => void;
}

export function HomeAddChoose({ modules, onAsk, onSpace, onBot, onClose }: HomeAddChooseProps) {
  const kinds = modules.map((module) => module.name).join(', ');

  return (
    <div className={styles.step}>
      <div className={styles.head}>
        <h2 className={styles.title}>What do you want to add?</h2>
        <button
          aria-label="Close"
          className={styles.close}
          type="button"
          onClick={onClose}
        ><X size={15} /></button>
      </div>
      <p className={styles.lead}>Miolo is made of spaces and bots. Not sure which? Ask the Space Builder.</p>
      <div className={styles.choices}>
        <button
          data-featured
          className={styles.choice}
          type="button"
          onClick={onAsk}
        >
          <span className={styles.choiceIcon}>
            <BotFace
              body={SPACE_BUILDER.face.body}
              color={SPACE_BUILDER.face.color}
              mood="resting"
              size={26}
            />
          </span>
          <span className={styles.badge}>easiest</span>
          <span className={styles.choiceName}>Ask the Space Builder</span>
          <p className={styles.choiceText}>
            A bot that sets things up with you. Tell it what you want to keep an eye on; it picks the space and its bots, and asks before each step.
          </p>
          <span className={styles.example}>For example: <em>&ldquo;warn me when my servers run out of disk&rdquo;</em></span>
        </button>
        <button
          className={styles.choice}
          type="button"
          onClick={onSpace}
        >
          <span className={styles.choiceIcon}><LayoutGrid size={20} /></span>
          <span className={styles.choiceName}>A space</span>
          <p className={styles.choiceText}>
            Connects Miolo to one thing of yours, such as a computer, an inbox or a project. It gets a card on the home screen, its own board and its own bots.
          </p>
          <span className={styles.example}>
            {kinds ? <>Kinds you have: <em>{kinds}</em></> : 'No kinds of space are installed yet.'}
          </span>
        </button>
        <button
          className={styles.choice}
          type="button"
          onClick={onBot}
        >
          <span className={styles.choiceIcon}><Sparkles size={20} /></span>
          <span className={styles.choiceName}>A bot</span>
          <p className={styles.choiceText}>
            An assistant with a name and a face that does work for you: answers in a chat, runs routines, keeps notes.
            It lives in a space, or on its own to look after several.
          </p>
          <span className={styles.example}>For example: <em>a bot that tells you every morning what changed</em></span>
        </button>
      </div>
    </div>
  );
}
