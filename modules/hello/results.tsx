import { helloWaitingResult } from './hello.schemas';
import { HelloWaitingRows } from './peek';
import styles from './peek.module.css';
import type { ViewResult, ViewResultProps } from '@miolo/module-kit';

function HelloWaitingResult({ data }: ViewResultProps) {
  const { items } = helloWaitingResult.parse(data);

  return (
    <div className={styles.peek}>
      <span className={styles.waiting} data-calm={items.length === 0 ? true : undefined}>{items.length > 0 ? `Waiting for you · ${items.length}` : 'Nothing waits for you'}</span>
      {items.length > 0 ? <HelloWaitingRows items={items} /> : null}
    </div>
  );
}

export default {
  waiting: { schema: helloWaitingResult, component: HelloWaitingResult },
} satisfies Partial<Record<string, ViewResult>>;
