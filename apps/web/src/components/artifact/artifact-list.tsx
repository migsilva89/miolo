import { use } from 'react';
import styles from './artifact.module.css';
import { artifactLinkContext } from './artifact.utils';
import type { ArtifactListItem } from '../../types/artifact.types';

interface ArtifactListProps {
  items: ArtifactListItem[];
}

export function ArtifactList({ items }: ArtifactListProps) {
  const onLink = use(artifactLinkContext);

  return (
    <ul className={styles.list}>
      {items.map((item, index) => (
        <li
          className={styles.row}
          data-tone={item.tone}
          key={`${item.title}-${index}`}
        >
          {item.icon ? <span className={styles.tile}>{item.icon}</span> : null}
          <span className={styles.rowText}>
            {item.url ? (
              <a
                className={styles.link}
                href={item.url}
                onClick={(event) => {
                  event.preventDefault();
                  onLink(item.url ?? '');
                }}
              >{item.title}</a>
            ) : <span>{item.title}</span>}
            {item.description ? <span className={styles.muted}>{item.description}</span> : null}
          </span>
          {item.tag ? (
            <span
              className={styles.badge}
              data-tone={item.tagTone}
            >{item.tag}</span>
          ) : null}
          {item.meta ? <span className={styles.meta}>{item.meta}</span> : null}
        </li>
      ))}
    </ul>
  );
}
