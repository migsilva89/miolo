import { useState } from 'react';
import { useCardData } from '../../hooks/use-card-data';
import { useModuleViews } from '../../hooks/use-module-views';
import { useSettings } from '../../hooks/use-settings';
import { rpc } from '../../services/rpc/rpc.client';
import { ModuleBoundary } from '../module/module-boundary';
import { ModuleStyle } from '../module/module-style';
import { SpaceBoardAsk } from './space-board-ask';
import { SpaceBoardLinks } from './space-board-links';
import styles from './space-window.module.css';
import { spaceBoardRunner, spaceBoardWork } from './space.utils';
import type { InstanceSummary } from '@miolo/contracts';
import type { ViewAskOptions, ViewBoardProps, ViewRunResult } from '@miolo/module-kit';

interface SpaceBoardProps {
  instance: InstanceSummary;
  onAsk: (text: string, options?: ViewAskOptions) => void;
  onLink: (url: string) => void;
  isLook?: boolean;
}

export function SpaceBoard({ instance, onAsk, onLink, isLook = false }: SpaceBoardProps) {
  const { settings } = useSettings(instance.id);
  const { data, failure } = useCardData(instance.id, instance.state.reason, instance.dataAt);
  const [asking, setAsking] = useState<{ question: string; answer: (isAllowed: boolean) => void; x: number; y: number } | null>(null);
  const [pressed, setPressed] = useState({ x: 0, y: 0 });
  const views = useModuleViews();
  const Board = views?.[instance.module]?.board;

  const runner = spaceBoardRunner(instance.id);

  const work: ViewBoardProps['run'] = async (tool, input = {}) => {
    const call = async (isAllowed: boolean) => rpc.cards.run({
      instanceId: instance.id,
      tool,
      input,
      isAllowed,
    }).catch((error: unknown) => ({ status: 'failed' as const, reason: error instanceof Error ? error.message : String(error) }));

    const first = await call(false);

    if (first.status !== 'ask') {
      return first;
    }

    const isAllowed = await new Promise<boolean>((resolve) => {
      setAsking({
        question: first.question,
        answer: resolve,
        ...pressed,
      });
    });

    setAsking(null);

    if (!isAllowed) {
      return { status: 'cancelled' } satisfies ViewRunResult;
    }

    const second = await call(true);

    return second.status === 'ask' ? { status: 'failed', reason: second.question } : second;
  };

  if (!isLook) {
    spaceBoardWork(instance.id, work);
  }

  if (!instance.enabled) {
    return <p className={styles.empty}>This space is turned off. Turn it on in its settings.</p>;
  }

  if (!views) {
    return null;
  }

  if (!Board) {
    return <p className={styles.empty}>{instance.parts.length === 0 && instance.state.level === 'broken' ? `This space did not start: ${instance.state.reason}` : 'This module has no board.'}</p>;
  }

  return (
    <ModuleBoundary module={instance.module}>
      {failure ? <p className={styles.empty}>{failure}</p> : null}
      {asking ? (
        <SpaceBoardAsk
          question={asking.question}
          x={asking.x}
          y={asking.y}
          onAnswer={asking.answer}
        />
      ) : null}
      <SpaceBoardLinks
        onLink={onLink}
        onPress={(x, y) => {
          setPressed({ x, y });
        }}
      >
        <ModuleStyle>
          <div className={styles.shell}>
            <Board
              ask={onAsk}
              changedAt={instance.changedAt}
              data={data}
              instanceId={instance.id}
              label={instance.label}
              open={(url, options) => (options?.isExternal ? void rpc.system.openUrl({ url }).catch(() => undefined) : onLink(url))}
              run={runner.run}
              settings={settings?.values ?? {}}
              state={instance.state}
            />
          </div>
        </ModuleStyle>
      </SpaceBoardLinks>
    </ModuleBoundary>
  );
}
