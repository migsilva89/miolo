import styles from './board.module.css';
import settingsSchema from './settings';
import type { ViewBoardProps } from '@miolo/module-kit';

export default function TemplateBoard({ label, settings }: ViewBoardProps) {
  const { greeting } = settingsSchema.parse(settings);

  return (
    <div className={styles.board}>
      <p className={styles.greeting}>{greeting}</p>
      <p className={styles.from}>from {label}</p>
    </div>
  );
}
