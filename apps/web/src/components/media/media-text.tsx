import { ChatMarkdown } from '../chat/chat-markdown';
import styles from './media.module.css';
import { mediaCsv, mediaJson } from './media.utils';
import type { MediaTextKind } from '../../types/media.types';

interface MediaTextProps {
  kind: MediaTextKind;
  text: string;
}

export function MediaText({ kind, text }: MediaTextProps) {
  if (kind === 'csv') {
    const [head = [], ...rows] = mediaCsv(text);

    return (
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead><tr>{head.map((cell, index) => <th key={index}>{cell}</th>)}</tr></thead>
          <tbody>{rows.map((row, index) => <tr key={index}>{row.map((cell, column) => <td key={column}>{cell}</td>)}</tr>)}</tbody>
        </table>
      </div>
    );
  }

  if (kind === 'markdown') {
    return <div className={styles.text}><ChatMarkdown text={text} /></div>;
  }

  return <pre className={styles.plain}>{kind === 'json' ? mediaJson(text) : text}</pre>;
}
