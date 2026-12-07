import type { MemoryLearning } from '@miolo/contracts';

export function panelBotUsageLearning(learning: MemoryLearning): string {
  const since = new Date(learning.since).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

  return `It has used ${learning.tokens.toLocaleString('en-GB')} tokens (${new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'USD' }).format(learning.cost)}) in ${learning.reviews} ${learning.reviews === 1 ? 'review' : 'reviews'} since ${since}`;
}
