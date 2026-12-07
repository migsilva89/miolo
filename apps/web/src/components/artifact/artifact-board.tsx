import { CaptureUpdateAction, Excalidraw, getSceneVersion, restoreElements } from '@excalidraw/excalidraw';
import '@excalidraw/excalidraw/index.css';
import { artifactBoard } from '@miolo/contracts';
import { useEffect, useRef } from 'react';
import { ARTIFACT_BOARD_ASSETS, ARTIFACT_BOARD_BACKGROUND, ARTIFACT_BOARD_FONT, ARTIFACT_BOARD_SAVE_MS, ARTIFACT_BOARD_UI } from './artifact.constants';
import styles from './artifact.module.css';
import { artifactBoardPicture } from './artifact.utils';
import type { ArtifactBoardDrawn } from '../../types/artifact.types';
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types';
import type { BinaryFiles, ExcalidrawImperativeAPI } from '@excalidraw/excalidraw/types';
import type { ArtifactSummary, ArtifactBoard as Board } from '@miolo/contracts';

Object.assign(window, { EXCALIDRAW_ASSET_PATH: ARTIFACT_BOARD_ASSETS });

interface ArtifactBoardProps {
  board: Board;
  version: number;
  isReadOnly: boolean;
  needsPicture: boolean;
  onSave: (board: Board, picture: string, version: number) => Promise<ArtifactSummary>;
  onPicture: (picture: string) => void;
}

export function ArtifactBoard({ board, version, isReadOnly, needsPicture, onSave, onPicture }: ArtifactBoardProps) {
  const drawn = useRef({ version, scene: -1 });
  const pending = useRef<(() => Promise<void>) | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const picture = async ({ elements, files }: ArtifactBoardDrawn) => {
    return `data:image/png;base64,${await artifactBoardPicture({ elements, files })}`;
  };

  const save = async (next: ArtifactBoardDrawn) => {
    const elements = next.elements.filter((element) => !element.isDeleted);
    const saved = await onSave(artifactBoard.parse({ elements, files: next.files }), await picture({ elements, files: next.files }), drawn.current.version);

    drawn.current.version = saved.version;
  };

  const ready = async (api: ExcalidrawImperativeAPI) => {
    if (api.getSceneElements().length === 0 && board.elements.length > 0) {
      setTimeout(() => void ready(api), ARTIFACT_BOARD_SAVE_MS / 2);

      return;
    }

    await document.fonts.load(ARTIFACT_BOARD_FONT);

    const elements = restoreElements(api.getSceneElements(), null, { refreshDimensions: true, repairBindings: true });

    drawn.current.scene = getSceneVersion(elements);
    api.updateScene({ elements, captureUpdate: CaptureUpdateAction.NEVER });
    api.scrollToContent(undefined, { fitToContent: true, animate: false });

    if (needsPicture) {
      onPicture(await picture({ elements, files: api.getFiles() }));
    }
  };

  useEffect(() => () => {
    clearTimeout(timer.current);
    void pending.current?.();
  }, []);

  return (
    <div data-keeps-escape className={styles.board}>
      <Excalidraw
        excalidrawAPI={(api) => {
          setTimeout(() => void ready(api), ARTIFACT_BOARD_SAVE_MS / 2);
        }}
        initialData={() => {
          // SAFETY: artifactBoard parsed every element's id and type, and restoreElements fills each field Excalidraw needs.
          const elements = restoreElements(board.elements as ExcalidrawElement[], null, { refreshDimensions: true, repairBindings: true });

          drawn.current.scene = getSceneVersion(elements);

          return {
            elements,
            // SAFETY: the files were saved by this board from Excalidraw's own getFiles().
            files: board.files as BinaryFiles,
            appState: { viewBackgroundColor: ARTIFACT_BOARD_BACKGROUND, currentItemFontFamily: 5 },
            scrollToContent: true,
          };
        }}
        theme="dark"
        UIOptions={ARTIFACT_BOARD_UI}
        viewModeEnabled={isReadOnly}
        onChange={(elements, _state, files) => {
          const scene = getSceneVersion(elements);

          if (isReadOnly || scene === drawn.current.scene) {
            return;
          }

          const flush = () => {
            pending.current = null;

            return save({ elements, files });
          };

          drawn.current.scene = scene;
          pending.current = flush;
          clearTimeout(timer.current);
          timer.current = setTimeout(() => void flush(), ARTIFACT_BOARD_SAVE_MS);
        }}
      />
    </div>
  );
}
