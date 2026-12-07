import styles from './peek.module.css';
import settingsSchema from './settings';
import type { ViewPeekProps } from '@miolo/module-kit';

export default function TemplatePeek({ settings }: ViewPeekProps) {
  const { greeting } = settingsSchema.parse(settings);

  return (
    <div className={styles.peek}>
      <p className={styles.greeting}>“{greeting}”</p>
      <p className={styles.note}>the greeting in this space&apos;s settings</p>
    </div>
  );
}
