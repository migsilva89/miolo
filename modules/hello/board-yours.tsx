import { BotFace } from '@miolo/ui';
import { BoardShows } from './board-kit';
import styles from './board.module.css';

const YOURS_IDEAS = [
  ['🌱', 'Garden', 'Tells you when to water, from the weather'],
  ['🏃', 'Training', 'Your runs and the plan for race day'],
  ['✈️', 'Travel', 'Bookings from your mail, check-in reminders'],
  ['🏠', 'Home', 'Bills, repairs and the smart plugs'],
  ['🎒', 'School', 'Homework, trips and the teachers\' emails'],
  ['🧾', 'Invoices', 'Who paid, who is late, a nudge for them'],
  ['🚗', 'Car', 'Service, insurance and tolls'],
  ['📚', 'Reading', 'What to read next, notes from what you read'],
  ['🛠️', 'Side project', 'Issues, deploys and what users say'],
  ['💊', 'Health', 'Appointments and prescriptions'],
  ['🍳', 'Recipes', 'What to cook with what is in the fridge'],
  ['📈', 'Investments', 'A weekly look, alerts when something moves'],
] as const;

export function BoardYours() {
  return (
    <div className={styles.yours}>
      <div className={styles.yoursHead}>
        <h3 className={styles.yoursTitle}>If you can describe it, it can be a space.</h3>
        <p className={styles.about}>
          A space is not a fixed app. It is whatever you want looked after, with the accounts it needs and as many bots as you
          like. Tell the Space Builder what you want, and it sets the space up with you.
        </p>
      </div>
      <div className={styles.chat}>
        <p className={styles.say} data-me>I want to keep my plants alive while I travel.</p>
        <div className={styles.reply}>
          <BotFace
            body="hexagon"
            color="violet"
            mood="resting"
            size={30}
          />
          <p className={styles.say}>
            I can make a <b>Garden</b> space with a <b>Gardener</b> bot. Every morning it reads the weather and tells you which
            plants need water; while you are away, it messages whoever waters them. Shall I set it up?
          </p>
        </div>
        <span className={styles.chatHint}>The Space Builder, from the + on the home screen</span>
      </div>
      <ul aria-label="Ideas" className={styles.ideas}>
        {YOURS_IDEAS.map(([icon, name, about]) => (
          <li className={styles.idea} key={name}>
            <span className={styles.ideaIcon}>{icon}</span>
            <span className={styles.ideaName}>{name}</span>
            <span className={styles.ideaAbout}>{about}</span>
          </li>
        ))}
        <li className={styles.idea} data-more>
          <span className={styles.ideaIcon}>＋</span>
          <span className={styles.ideaName}>Anything else</span>
          <span className={styles.ideaAbout}>As many spaces as you want, each with its own bots</span>
        </li>
      </ul>
      <BoardShows items={['As many spaces as you want', 'Each with its own data, accounts and bots', 'Bots can work across spaces', 'It all runs on your computer']} />
    </div>
  );
}
