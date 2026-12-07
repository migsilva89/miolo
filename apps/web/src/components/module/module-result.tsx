import { useModuleViews } from '../../hooks/use-module-views';
import { moduleToolDrawn } from '../../types/module.types';
import { ModuleBoundary } from './module-boundary';
import styles from './module-result.module.css';
import type { BotToolCall } from '@miolo/contracts';

interface ModuleResultProps {
  tool: BotToolCall;
}

export function ModuleResult({ tool }: ModuleResultProps) {
  const views = useModuleViews();
  const parsed = tool.status === 'done' && tool.output !== null ? moduleToolDrawn.safeParse(tool.output) : null;

  if (!parsed?.success) {
    return null;
  }

  const { module, kind, data } = parsed.data.result;
  const renderer = views?.[module]?.results?.[kind];

  if (!renderer?.schema.safeParse(data).success) {
    return null;
  }

  const Drawn = renderer.component;

  return (
    <div className={styles.result}>
      <ModuleBoundary module={module}>
        <Drawn data={data} />
      </ModuleBoundary>
    </div>
  );
}
