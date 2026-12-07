import { createStateStore } from '@json-render/core';
import { artifactState } from '@miolo/contracts';
import { DropdownMenu, Tooltip } from '@miolo/ui';
import { ChevronDown, Download, History, MoreHorizontal, Pencil, Plus, Trash2, X } from 'lucide-react';
import { lazy, Suspense, useEffect, useState } from 'react';
import { useArtifacts } from '../../hooks/use-artifacts';
import { rpc } from '../../services/rpc/rpc.client';
import { ArtifactBlocks } from './artifact-blocks';
import { ArtifactFrame } from './artifact-frame';
import { ArtifactPaneEmpty } from './artifact-pane-empty';
import { ARTIFACT_STATE_SAVE_MS } from './artifact.constants';
import styles from './artifact.module.css';
import { artifactIsBlocks, artifactIsBoard, artifactWhen, artifactWho } from './artifact.utils';
import type { ArtifactPaneShown } from '../../types/artifact.types';
import type { ReactNode } from 'react';

const ArtifactBoard = lazy(() => import('./artifact-board').then((module) => ({ default: module.ArtifactBoard })));

interface ArtifactPaneProps {
  instanceId: string;
  artifactId: string | null;
  isBoards: boolean;
  onArtifact: (artifactId: string) => void;
  onLink: (url: string) => void;
  onClose?: () => void;
  lead?: ReactNode;
  end?: ReactNode;
}

export function ArtifactPane({ instanceId, artifactId, isBoards, onArtifact, onLink, onClose, lead = null, end = null }: ArtifactPaneProps) {
  const { artifacts: everything, refresh } = useArtifacts(instanceId);
  const artifacts = everything?.filter((item) => (item.kind === 'whiteboard') === isBoards) ?? null;
  const summary = artifacts?.find((candidate) => candidate.id === artifactId) ?? artifacts?.at(0) ?? null;
  const [olderVersion, setOlderVersion] = useState<number | null>(null);
  const [shown, setShown] = useState<ArtifactPaneShown | null>(null);
  const [isRenaming, setIsRenaming] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [restores, setRestores] = useState(0);
  const version = olderVersion ?? summary?.version ?? null;
  const summaryId = summary?.id ?? null;

  useEffect(() => {
    if (summaryId === null || version === null) {
      return;
    }

    let alive = true;

    void Promise.all([
      rpc.artifacts.get({
        instanceId,
        artifactId: summaryId,
        version,
      }),
      rpc.artifacts.versions({ instanceId, artifactId: summaryId }),
    ]).then(([artifact, versions]) => {
      if (alive) {
        setShown({
          artifact,
          versions,
          store: createStateStore(artifact.spec.state),
        });
      }
    }).catch(() => {
      if (alive) {
        setFailure('This artifact could not be read.');
      }
    });

    return () => {
      alive = false;
    };
  }, [instanceId, summaryId, version]);

  useEffect(() => {
    if (!shown || olderVersion !== null) {
      return;
    }

    let timer: ReturnType<typeof setTimeout> | undefined;
    const { artifact, store } = shown;

    const unsubscribe = store.subscribe(() => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        void rpc.artifacts.saveState({
          instanceId,
          artifactId: artifact.id,
          version: artifact.version,
          state: artifactState.parse(store.getSnapshot()),
        }).then(refresh).catch(() => setFailure('Your answer was not saved: the artifact changed meanwhile. Try again.'));
      }, ARTIFACT_STATE_SAVE_MS);
    });

    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, [shown, olderVersion, instanceId, refresh]);

  if (artifacts === null) {
    return <div className={styles.pane} />;
  }

  const newBoard = async () => {
    const made = await rpc.artifacts.newBoard({ instanceId }).catch(() => null);

    if (made) {
      refresh();
      onArtifact(made.id);
    } else {
      setFailure('The whiteboard was not made.');
    }
  };

  if (!summary) {
    return (
      <ArtifactPaneEmpty
        end={end}
        isBoards={isBoards}
        lead={lead}
        onClose={onClose}
        onNew={() => void newBoard()}
      />
    );
  }

  const artifact = shown?.artifact.id === summary.id ? shown.artifact : null;
  const target = { instanceId, artifactId: summary.id };

  const rename = async (title: string) => {
    setIsRenaming(false);

    if (title.trim() && title.trim() !== summary.title) {
      await rpc.artifacts.rename({ ...target, title: title.trim() }).then(refresh).catch(() => setFailure('The name was not saved.'));
    }
  };

  const restore = async (fromVersion: number) => {
    await rpc.artifacts.restore({
      ...target,
      version: summary.version,
      fromVersion,
    })
      .then(() => {
        setOlderVersion(null);
        setRestores((count) => count + 1);
        refresh();
      })
      .catch(() => setFailure('That version could not be brought back.'));
  };

  const saveImage = async () => {
    await rpc.artifacts.saveImage(target).catch(() => setFailure('There is no picture of this artifact yet. Try again in a moment.'));
  };

  const remove = async () => {
    await rpc.artifacts.remove(target).then(refresh).catch(() => setFailure('The artifact was not removed.'));
  };

  const removeItem = isRemoving ? {
    label: `Remove "${summary.title}" and its versions`,
    onSelect: () => void remove(),
  } : {
    label: 'Remove…',
    onSelect: (event: Event) => {
      event.preventDefault();
      setIsRemoving(true);
    },
  };

  const artifactBody = () => {
    if (!shown || !artifact) {
      return null;
    }

    if (artifactIsBoard(artifact.spec)) {
      const shownVersion = artifact.version;
      const botVersion = Math.max(0, ...shown.versions.filter((item) => item.by !== 'owner').map((item) => item.version));

      return (
        <Suspense fallback={null}>
          <ArtifactBoard
            board={artifact.spec.whiteboard}
            isReadOnly={olderVersion !== null}
            key={olderVersion === null ? `${artifact.id}@${botVersion}@${restores}` : `${artifact.id}@v${olderVersion}`}
            needsPicture={shown.versions.find((item) => item.version === shownVersion)?.by !== 'owner'}
            version={shownVersion}
            onPicture={(picture) => {
              void rpc.artifacts.savePicture({
                ...target,
                version: shownVersion,
                picture,
              }).catch(() => undefined);
            }}
            onSave={async (whiteboard, picture, from) => {
              setFailure(null);

              return rpc.artifacts.saveBoard({
                ...target,
                version: from,
                whiteboard,
                picture,
              }).catch((error: unknown) => {
                setFailure('Your last strokes were not saved: a bot changed this board meanwhile.');

                throw error;
              }).finally(refresh);
            }}
          />
        </Suspense>
      );
    }

    if (artifactIsBlocks(artifact.spec)) {
      return (
        <ArtifactBlocks
          key={`${artifact.id}@${artifact.version}`}
          spec={artifact.spec}
          store={shown.store}
          onLink={onLink}
        />
      );
    }

    return (
      <ArtifactFrame
        html={artifact.spec.html}
        key={`${artifact.id}@${artifact.version}`}
        title={artifact.title}
        onLink={onLink}
        onPicture={shown.versions.find((item) => item.version === artifact.version)?.by === 'owner' ? undefined : (picture) => {
          void rpc.artifacts.savePicture({
            ...target,
            version: artifact.version,
            picture,
          }).catch(() => undefined);
        }}
      />
    );
  };

  return (
    <div className={styles.pane}>
      <div className={styles.head}>
        {lead}
        {isRenaming ? (
          <span className={styles.pick}>
            <span className={styles.emoji}>{summary.emoji}</span>
            <input
              data-menu-focus
              aria-label="Artifact name"
              className={styles.rename}
              defaultValue={summary.title}
              onBlur={(event) => void rename(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.currentTarget.blur();
                } else if (event.key === 'Escape') {
                  event.stopPropagation();
                  setIsRenaming(false);
                }
              }}
            />
          </span>
        ) : (
          <DropdownMenu
            align="start"
            items={artifacts.map((item) => ({
              label: `${item.emoji}  ${item.title} · ${artifactWho(item.updatedBy)}, ${artifactWhen(item.updatedAt)}`,
              onSelect: () => {
                setOlderVersion(null);
                setFailure(null);
                onArtifact(item.id);
              },
            }))}
            label="Artifacts in this space"
            trigger={(
              <button className={styles.pick} type="button">
                <span className={styles.emoji}>{summary.emoji}</span>
                <span className={styles.pickText}>
                  <span className={styles.title}>
                    <span className={styles.titleText}>{olderVersion === null ? summary.title : artifact?.title ?? summary.title}</span>
                    <ChevronDown className={styles.chevron} size={14} />
                  </span>
                  <span className={styles.who}>
                    {olderVersion === null ? `${artifactWho(summary.updatedBy)} · ${artifactWhen(summary.updatedAt)}` : `Version ${olderVersion} of ${summary.version}`}
                  </span>
                </span>
              </button>
            )}
          />
        )}
        <span className={styles.grow} />
        {isBoards ? (
          <button
            className={styles.button}
            type="button"
            onClick={() => void newBoard()}
          ><Plus size={14} />New</button>
        ) : null}
        {shown && shown.versions.length > 1 ? (
          <DropdownMenu
            align="end"
            items={shown.versions.map((item) => ({
              label: `v${item.version} · ${artifactWho(item.by)}, ${artifactWhen(item.createdAt)}${item.version === summary.version ? ' (latest)' : ''}`,
              onSelect: () => setOlderVersion(item.version === summary.version ? null : item.version),
            }))}
            label="Versions"
            trigger={(
              <button className={styles.version} type="button">
                <History size={13} />
                v{version}
              </button>
            )}
          />
        ) : null}
        <DropdownMenu
          align="end"
          items={[
            { label: 'Rename', icon: <Pencil size={14} />, keepsFocus: true, onSelect: () => setIsRenaming(true) },
            { label: 'Save as image', icon: <Download size={14} />, onSelect: () => void saveImage() },
            {
              ...removeItem,
              icon: <Trash2 size={14} />,
              destructive: true,
              separatorBefore: true,
            },
          ]}
          label="Artifact options"
          trigger={(
            <button
              aria-label="Artifact options"
              className={styles.tool}
              type="button"
            ><MoreHorizontal size={15} /></button>
          )}
          onOpenChange={() => setIsRemoving(false)}
        />
        {onClose ? (
          <Tooltip content={isBoards ? 'Close whiteboards' : 'Close artifacts'} side="bottom">
            <button
              aria-label={isBoards ? 'Close whiteboards' : 'Close artifacts'}
              className={styles.tool}
              type="button"
              onClick={onClose}
            ><X size={15} /></button>
          </Tooltip>
        ) : null}
        {end}
      </div>
      {olderVersion === null ? null : (
        <div className={styles.older}>
          <span>An earlier version, as it was.</span>
          <span className={styles.grow} />
          <button
            className={styles.button}
            type="button"
            onClick={() => void restore(olderVersion)}
          >Bring it back</button>
          <button
            className={styles.button}
            type="button"
            onClick={() => setOlderVersion(null)}
          >Show the latest</button>
        </div>
      )}
      {failure ? <p className={styles.failure} role="alert">{failure}</p> : null}
      <div className={styles.body} data-kind={summary.kind}>{artifactBody()}</div>
    </div>
  );
}
