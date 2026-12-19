import { cardChanges, cardChangesApply } from '@miolo/contracts';
import { useState, useSyncExternalStore } from 'react';
import { useCardData } from '../../hooks/use-card-data';
import { useModuleViews } from '../../hooks/use-module-views';
import { useSettings } from '../../hooks/use-settings';
import { rpc } from '../../services/rpc/rpc.client';
import { ModuleBoundary } from '../module/module-boundary';
import { ModuleStyle } from '../module/module-style';
import { SpaceBoardAsk } from './space-board-ask';
import { SpaceBoardLinks } from './space-board-links';
import { SpaceBoardMark } from './space-board-mark';
import styles from './space-window.module.css';
import { spaceBoardPending, spaceBoardRunner, spaceBoardShown, spaceBoardWork } from './space.utils';
import type { SpaceBoardInput, SpaceBoardPending } from '../../types/space.types';
import type { CardRunResult, InstanceSummary } from '@miolo/contracts';
import type * as ModuleKitTypes from '@miolo/module-kit';

const SPACE_BOARD_FAILURE_MS = 5000;

interface SpaceBoardProps {
  instance: InstanceSummary;
  onAsk: (text: string, options?: ModuleKitTypes.ViewAskOptions) => void;
  onLink: (url: string) => void;
  isLook?: boolean;
}

export function SpaceBoard({ instance, onAsk, onLink, isLook = false }: SpaceBoardProps) {
  const { settings } = useSettings(instance.id);
  const { data, at, failure } = useCardData(instance.id, instance.state.reason, instance.dataAt);
  const [asking, setAsking] = useState<{ question: string; answer: (isAllowed: boolean) => void; x: number; y: number } | null>(null);
  const [failed, setFailed] = useState<{ reason: string; x: number; y: number } | null>(null);
  const [pressed, setPressed] = useState({ x: 0, y: 0 });
  const views = useModuleViews();
  const Board = views?.[instance.module]?.board;

  const runner = spaceBoardRunner(instance.id);
  const pending = spaceBoardShown(useSyncExternalStore(runner.subscribe, () => runner.pending), at);
  const shown = pending.reduce((current, entry) => cardChangesApply(current, entry.expect), data);

  const act = async (tool: string, input: SpaceBoardInput, options: ModuleKitTypes.ViewRunOptions): Promise<ModuleKitTypes.ViewRunResult> => {
    const { onAllowed } = options;
    const place = { ...pressed };
    const expect = options.expect === undefined ? undefined : cardChanges.safeParse(options.expect);

    if (expect?.success === false) {
      return { status: 'failed', reason: `The Board's expected changes are not valid: ${expect.error.issues.map((issue) => issue.message).join('; ')}` };
    }

    const call = async (isAllowed: boolean): Promise<CardRunResult> => rpc.cards.run({
      instanceId: instance.id,
      tool,
      input,
      isAllowed,
    }).catch((error: unknown) => ({ status: 'failed' as const, reason: error instanceof Error ? error.message : String(error) }));

    const show = (): SpaceBoardPending => {
      const added: SpaceBoardPending = { expect: expect?.data ?? [], ...place, at: null };

      spaceBoardPending(runner, (current) => [...spaceBoardShown(current, at), added]);

      return added;
    };

    let entry: SpaceBoardPending | null = null;
    let answer: CardRunResult;

    if (instance.writes.includes(tool)) {
      const first = await call(false);

      if (first.status !== 'ask') {
        return first.status === 'failed' ? first : { status: 'failed', reason: 'The action did not ask first.' };
      }

      const isAllowed = await new Promise<boolean>((resolve) => {
        setAsking({
          question: first.question,
          answer: resolve,
          ...place,
        });
      });

      setAsking(null);

      if (!isAllowed) {
        return { status: 'cancelled' };
      }

      entry = show();
      onAllowed?.();
      answer = await call(true);
    } else {
      if (expect) {
        entry = show();
      }

      onAllowed?.();

      answer = await call(false);
    }

    const ended = entry;

    if (answer.status === 'done' || answer.status === 'late') {
      spaceBoardPending(runner, (current) => current.map((candidate) => (candidate === ended ? { ...candidate, at: answer.at } : candidate)));

      return answer.status === 'done' ? { status: 'done', text: answer.text, data: answer.data } : { status: 'late', text: answer.text };
    }

    spaceBoardPending(runner, (current) => current.filter((candidate) => candidate !== ended));

    if (answer.status === 'running') {
      return { status: 'cancelled' };
    }

    const reason = answer.status === 'ask' ? answer.question : answer.reason;

    if (ended) {
      const notice = { reason, ...place };

      setFailed(notice);
      setTimeout(() => setFailed((current) => (current === notice ? null : current)), SPACE_BOARD_FAILURE_MS);
    }

    return { status: 'failed', reason };
  };

  const work: ModuleKitTypes.ViewBoardProps['run'] = async (tool, input = {}, options = {}) => {
    const key = JSON.stringify([tool, input]);
    const known = runner.calls.get(key);

    if (known) {
      return known;
    }

    const running = act(tool, input, options).finally(() => runner.calls.delete(key));

    runner.calls.set(key, running);

    return running;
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
      {pending.filter((entry) => entry.expect.length === 0).map((entry) => (
        <SpaceBoardMark
          key={`${entry.x}:${entry.y}:${entry.at ?? ''}`}
          x={entry.x}
          y={entry.y}
        />
      ))}
      {failed ? (
        <SpaceBoardMark
          failure={failed.reason}
          x={failed.x}
          y={failed.y}
        />
      ) : null}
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
              data={shown}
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
