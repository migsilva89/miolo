import { SegmentedControl } from '@miolo/ui';
import { helloSampleState } from './hello.schemas';
import type { z } from 'zod';

const SAMPLE_LABELS = { full: 'Full', loading: 'Loading', empty: 'Empty', error: 'Error' } satisfies Record<z.infer<typeof helloSampleState>, string>;

export function BoardSample({ value, onChange }: { value: z.infer<typeof helloSampleState>; onChange: (state: z.infer<typeof helloSampleState>) => void }) {
  return (
    <SegmentedControl
      label="Sample state"
      options={helloSampleState.options.map((state) => ({ value: state, label: SAMPLE_LABELS[state] }))}
      value={value}
      onValueChange={(next) => onChange(helloSampleState.catch('full').parse(next))}
    />
  );
}
