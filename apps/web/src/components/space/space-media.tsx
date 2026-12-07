import { ArtifactPane } from '../artifact/artifact-pane';
import { MediaPane } from '../media/media-pane';
import { SpaceShelf } from './space-shelf';
import type { SpaceView } from '../../types/space.types';
import type { ReactNode } from 'react';

interface SpaceMediaProps {
  instanceId: string;
  pane: 'artifacts' | 'media';
  view: SpaceView;
  isAlone: boolean;
  end: ReactNode;
  onChange: (change: Partial<SpaceView>) => void;
  onLink: (url: string) => void;
}

export function SpaceMedia({ instanceId, pane, view, isAlone, end, onChange, onLink }: SpaceMediaProps) {
  const shelf = isAlone ? null : (
    <SpaceShelf
      shown={pane}
      onShow={(next) => onChange({ pane: next })}
    />
  );

  return pane === 'media' ? (
    <MediaPane
      end={end}
      fileId={view.fileId ?? null}
      instanceId={instanceId}
      key={`${instanceId}/media`}
      lead={shelf}
      onFile={(fileId) => onChange({ fileId })}
    />
  ) : (
    <ArtifactPane
      artifactId={view.artifactId ?? null}
      end={end}
      instanceId={instanceId}
      isBoards={false}
      key={`${instanceId}/artifacts`}
      lead={shelf}
      onArtifact={(artifactId) => onChange({ artifactId })}
      onLink={onLink}
    />
  );
}
