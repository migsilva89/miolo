import { BotFace } from '@miolo/ui';
import { HELLO_BOTS } from './hello.constants';
import { helloData } from './hello.schemas';
import { helloWaiting } from './hello.utils';
import styles from './peek.module.css';
import type * as HelloSchemas from './hello.schemas';
import type { ViewPeekProps } from '@miolo/module-kit';
import type { z } from 'zod';

const HELLO_PEEK_SHOWN = 3;

export function HelloWaitingRows({ items }: { items: z.infer<typeof HelloSchemas.helloWaitingItem>[] }) {
  return (
    <ul className={styles.list}>
      {items.map((item) => {
        const bot = Object.values(HELLO_BOTS).find((candidate) => candidate.name === item.bot);

        return (
          <li className={styles.item} key={`${item.example}-${item.text}`}>
            {bot ? (
              <BotFace
                body={bot.face.body}
                color={bot.face.color}
                mood="asking"
                size={24}
              />
            ) : null}
            <span className={styles.text}>
              <span className={styles.title}>{item.text}</span>
              <span className={styles.meta}>{item.bot} · {item.example}</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export default function HelloPeek({ data, onOpen }: ViewPeekProps) {
  const parsed = helloData.safeParse(data);

  if (!parsed.success) {
    return null;
  }

  const items = helloWaiting(parsed.data, parsed.data.hidden);

  return (
    <div className={styles.peek}>
      <span className={styles.waiting} data-calm={items.length === 0 ? true : undefined}>{items.length > 0 ? `Waiting for you · ${items.length}` : 'Nothing waits for you'}</span>
      {items.length > 0 ? <HelloWaitingRows items={items.slice(0, HELLO_PEEK_SHOWN)} /> : null}
      <span className={styles.foot}>
        {Object.keys(HELLO_BOTS).length} bots at work{items.length > HELLO_PEEK_SHOWN ? ` · ${items.length - HELLO_PEEK_SHOWN} more` : ''}
        <button className={styles.open} type="button" onClick={onOpen}>Open the space</button>
      </span>
    </div>
  );
}
