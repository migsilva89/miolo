import { GlassCard } from '@miolo/ui';
import { z } from 'zod';
import type { ViewResult, ViewResultProps } from '@miolo/module-kit';

const templateGreetingResult = z.object({ greeting: z.string(), label: z.string() });

function TemplateGreeting({ data }: ViewResultProps) {
  const { greeting, label } = templateGreetingResult.parse(data);

  return (
    <GlassCard
      icon="🧩"
      level="calm"
      reason={greeting}
      title={label}
    />
  );
}

export default {
  greeting: { schema: templateGreetingResult, component: TemplateGreeting },
} satisfies Partial<Record<string, ViewResult>>;
