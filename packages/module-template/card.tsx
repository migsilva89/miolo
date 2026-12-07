import { GlassCard } from '@miolo/ui';
import type { ViewCardProps } from '@miolo/module-kit';

export default function TemplateCard({ label, state, onOpen }: ViewCardProps) {
  return (
    <GlassCard
      icon="🧩"
      level={state.level}
      reason={state.reason}
      title={label}
      onOpen={onOpen}
    />
  );
}
