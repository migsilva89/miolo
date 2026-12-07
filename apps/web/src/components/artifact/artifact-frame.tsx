import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { artifactFrameMessage } from '../../types/artifact.types';
import { ARTIFACT_FRAME_HEIGHT } from './artifact.constants';
import styles from './artifact.module.css';
import { artifactFonts, artifactFrameDocument, artifactFrameScroller, artifactHtmlPicture } from './artifact.utils';

interface ArtifactFrameProps {
  html: string;
  title: string;
  onLink: (url: string) => void;
  onPicture?: (picture: string) => void;
  onPreviewOpen?: () => void;
}

export function ArtifactFrame({ html, title, onLink, onPicture, onPreviewOpen }: ArtifactFrameProps) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState<number>(ARTIFACT_FRAME_HEIGHT.start);
  const [isWide, setIsWide] = useState(false);
  const isPreview = onPreviewOpen !== undefined && (isWide || height > ARTIFACT_FRAME_HEIGHT.preview);
  const linkRef = useRef(onLink);
  const pictureRef = useRef(onPicture);
  const [fonts, setFonts] = useState<{ html: string; css: string } | null>(null);

  useEffect(() => {
    let isAlive = true;

    void artifactFonts(html).then(async (css) => {
      if (isAlive) {
        setFonts({ html, css });
      }

      const picture = isAlive && pictureRef.current ? await artifactHtmlPicture(html) : null;

      if (isAlive && picture) {
        pictureRef.current?.(picture);
      }
    });

    return () => {
      isAlive = false;
    };
  }, [html]);

  useLayoutEffect(() => {
    linkRef.current = onLink;
    pictureRef.current = onPicture;
  });

  useLayoutEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source !== frame.current?.contentWindow) {
        return;
      }

      const message = artifactFrameMessage.safeParse(event.data);

      if (!message.success) {
        return;
      }

      if (message.data.type === 'miolo.artifact-height') {
        setHeight(Math.max(ARTIFACT_FRAME_HEIGHT.min, Math.min(ARTIFACT_FRAME_HEIGHT.max, message.data.height)));
        setIsWide(message.data.isWide);
      } else if (message.data.type === 'miolo.artifact-wheel') {
        const scroller = artifactFrameScroller(frame.current);

        scroller?.dispatchEvent(new WheelEvent('wheel', { deltaX: message.data.dx, deltaY: message.data.dy }));
        scroller?.scrollBy({ left: message.data.dx, top: message.data.dy });
      } else if (navigator.userActivation.isActive) {
        linkRef.current(message.data.url);
      }
    };

    window.addEventListener('message', onMessage);

    return () => window.removeEventListener('message', onMessage);
  }, []);

  return (
    <div className={styles.frameBox} style={isPreview ? { maxHeight: ARTIFACT_FRAME_HEIGHT.preview } : undefined}>
      {fonts?.html === html ? (
        <iframe
          className={styles.frame}
          ref={frame}
          referrerPolicy="no-referrer"
          sandbox="allow-scripts"
          srcDoc={artifactFrameDocument(html, fonts.css)}
          style={{ height }}
          title={title}
        />
      ) : null}
      {isPreview ? (
        <button
          aria-label={`Open ${title} in Artifacts`}
          className={styles.framePreview}
          type="button"
          onClick={onPreviewOpen}
        />
      ) : null}
    </div>
  );
}
