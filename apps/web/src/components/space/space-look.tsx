import { GlassCard } from '@miolo/ui';
import { MotionConfig } from 'motion/react';
import { useCardData } from '../../hooks/use-card-data';
import { useModuleViews } from '../../hooks/use-module-views';
import { useSettings } from '../../hooks/use-settings';
import { ModuleBoundary } from '../module/module-boundary';
import { SpaceBoard } from './space-board';
import styles from './space-look.module.css';
import type { SpaceLooking } from '../../types/space.types';

interface SpaceLookProps {
  looking: SpaceLooking;
}

export function SpaceLook({ looking }: SpaceLookProps) {
  const { instance, width, isFocused, parts } = looking;
  const views = useModuleViews();
  const { settings } = useSettings(instance.id);
  const { data } = useCardData(instance.id, instance.state.reason, instance.dataAt);
  const Card = views?.[instance.module]?.card;
  const Peek = views?.[instance.module]?.peek;

  if (isFocused) {
    return (
      <MotionConfig reducedMotion="always">
        <div aria-hidden className={styles.look}>
          {views?.[instance.module]?.board ? (
            <div className={styles[width ?? 'wide']} data-look="board">
              <SpaceBoard
                isLook
                instance={instance}
                onAsk={() => undefined}
                onLink={() => undefined}
              />
            </div>
          ) : null}
        </div>
      </MotionConfig>
    );
  }

  const hasBoard = Boolean(views?.[instance.module]?.board);

  return (
    <div aria-hidden className={styles.look}>
      {parts.includes('card') ? (
        <div className={styles.card} data-look="card">
          {Card ? (
            <ModuleBoundary module={instance.module}>
              <Card
                instanceId={instance.id}
                label={instance.label}
                state={instance.state}
                onOpen={() => undefined}
              />
            </ModuleBoundary>
          ) : (
            <GlassCard
              icon="🧩"
              level={instance.state.level}
              reason={instance.state.reason}
              title={instance.label}
              onOpen={() => undefined}
            />
          )}
        </div>
      ) : null}
      {Peek && parts.includes('peek') ? (
        <div className={styles.peek} data-look="peek">
          <ModuleBoundary module={instance.module}>
            <Peek
              changedAt={instance.changedAt}
              data={data}
              instanceId={instance.id}
              label={instance.label}
              settings={settings?.values ?? {}}
              state={instance.state}
              onOpen={() => undefined}
            />
          </ModuleBoundary>
        </div>
      ) : null}
      {hasBoard && parts.includes('board') ? (
        <div className={styles.board} data-look="board">
          <SpaceBoard
            isLook
            instance={instance}
            onAsk={() => undefined}
            onLink={() => undefined}
          />
        </div>
      ) : null}
      {hasBoard && parts.includes('phone') ? (
        <div className={styles.phone} data-look="phone">
          <SpaceBoard
            isLook
            instance={instance}
            onAsk={() => undefined}
            onLink={() => undefined}
          />
        </div>
      ) : null}
    </div>
  );
}
