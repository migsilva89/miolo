import { MediaText } from './media-text';
import styles from './media.module.css';
import { mediaKind, mediaSize, mediaText, mediaTextKind } from './media.utils';
import type { MediaData } from '@miolo/contracts';

interface MediaViewProps {
  file: MediaData;
}

export function MediaView({ file }: MediaViewProps) {
  const kind = mediaKind(file.mediaType);

  if (kind === 'image') {
    return (
      <img
        alt={file.name}
        className={styles.image}
        src={`data:${file.mediaType};base64,${file.data}`}
      />
    );
  }

  if (kind === 'pdf') {
    return (
      <iframe
        className={styles.pdf}
        src={`data:${file.mediaType};base64,${file.data}`}
        title={file.name}
      />
    );
  }

  if (kind === 'video') {
    return (
      // oxlint-disable-next-line jsx-a11y/media-has-caption -- the owner's own files have no caption track.
      <video
        controls
        className={styles.video}
        src={`data:${file.mediaType};base64,${file.data}`}
      />
    );
  }

  if (kind === 'audio') {
    return (
      // oxlint-disable-next-line jsx-a11y/media-has-caption -- the owner's own files have no caption track.
      <audio
        controls
        className={styles.audio}
        src={`data:${file.mediaType};base64,${file.data}`}
      />
    );
  }

  if (mediaTextKind(kind)) {
    return <MediaText kind={kind} text={mediaText(file.data)} />;
  }

  return (
    <div className={styles.other}>
      <p className={styles.otherTitle}>{file.name}</p>
      <p className={styles.muted}>{`${file.mediaType} · ${mediaSize(file.size)} · Miolo cannot show this file here. Save it to open it.`}</p>
    </div>
  );
}
